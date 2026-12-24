"""Trusted Windows launcher. User scripts run only in the child AppContainer."""

import ctypes as c
from ctypes import wintypes as w
import msvcrt
import os
from pathlib import Path
import subprocess
import sys


kernel = c.WinDLL("kernel32", use_last_error=True)
userenv = c.WinDLL("userenv", use_last_error=True)
advapi = c.WinDLL("advapi32", use_last_error=True)
SIZE_T = c.c_size_t
PTR = c.c_void_p
DWORD = w.DWORD
HANDLE = w.HANDLE


def api(dll, name, result, *args):
    function = getattr(dll, name)
    function.restype = result
    function.argtypes = args
    return function


def check(result):
    if not result:
        raise c.WinError(c.get_last_error())
    return result


class SecurityCapabilities(c.Structure):
    _fields_ = [("sid", PTR), ("capabilities", PTR), ("count", DWORD), ("reserved", DWORD)]


class StartupInfoEx(c.Structure):
    _fields_ = [
        ("size", DWORD), ("reserved", w.LPWSTR), ("desktop", w.LPWSTR), ("title", w.LPWSTR),
        ("position_and_size", DWORD * 7), ("flags", DWORD), ("show", w.WORD),
        ("reserved_bytes", w.WORD), ("reserved_ptr", PTR),
        ("stdin", HANDLE), ("stdout", HANDLE), ("stderr", HANDLE), ("attributes", PTR),
    ]


class ProcessInfo(c.Structure):
    _fields_ = [("process", HANDLE), ("thread", HANDLE), ("pid", DWORD), ("tid", DWORD)]


class BasicJobLimits(c.Structure):
    _fields_ = [
        ("process_time", c.c_int64), ("job_time", c.c_int64), ("flags", DWORD),
        ("working_set_min", SIZE_T), ("working_set_max", SIZE_T), ("processes", DWORD),
        ("affinity", SIZE_T), ("priority", DWORD), ("scheduling", DWORD),
    ]


class ExtendedJobLimits(c.Structure):
    _fields_ = [
        ("basic", BasicJobLimits), ("io_counters", c.c_uint64 * 6),
        ("process_memory", SIZE_T), ("job_memory", SIZE_T),
        ("peak_process_memory", SIZE_T), ("peak_job_memory", SIZE_T),
    ]


def container_sid(name, create):
    out = PTR()
    if create:
        make = api(userenv, "CreateAppContainerProfile", w.LONG,
                   w.LPCWSTR, w.LPCWSTR, w.LPCWSTR, PTR, DWORD, c.POINTER(PTR))
        status = make(name, "GPTChat Python", "GPTChat local Python calculations", None, 0, c.byref(out))
        if status == 0:
            return out
        if status & 0xffffffff != 0x800700b7:  # HRESULT_FROM_WIN32(ERROR_ALREADY_EXISTS)
            raise OSError(f"CreateAppContainerProfile: {status & 0xffffffff:#x}")
    derive = api(userenv, "DeriveAppContainerSidFromAppContainerName", w.LONG, w.LPCWSTR, c.POINTER(PTR))
    status = derive(name, c.byref(out))
    if status:
        raise OSError(f"DeriveAppContainerSidFromAppContainerName: {status & 0xffffffff:#x}")
    return out


def set_directory_access(directory, sid, writable=False):
    convert = api(advapi, "ConvertSidToStringSidW", w.BOOL, PTR, c.POINTER(w.LPWSTR))
    name = w.LPWSTR()
    check(convert(sid, c.byref(name)))
    try:
        grant = f"*{name.value}:(OI)(CI){'M' if writable else 'RX'}"
    finally:
        api(kernel, "LocalFree", PTR, PTR)(c.cast(name, PTR))
    icacls = Path(os.environ["SystemRoot"]) / "System32" / "icacls.exe"
    args = [str(icacls), directory, "/grant:r", grant]
    if writable:
        args += ["/setintegritylevel", "(OI)(CI)L"]
    subprocess.run(args, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                   stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW,
                   timeout=10, check=True)


def launch(sid, arguments):
    close = api(kernel, "CloseHandle", w.BOOL, HANDLE)
    create_job = api(kernel, "CreateJobObjectW", HANDLE, PTR, w.LPCWSTR)
    set_job = api(kernel, "SetInformationJobObject", w.BOOL, HANDLE, c.c_int, PTR, DWORD)
    init = api(kernel, "InitializeProcThreadAttributeList", w.BOOL, PTR, DWORD, DWORD, c.POINTER(SIZE_T))
    update = api(kernel, "UpdateProcThreadAttribute", w.BOOL,
                 PTR, DWORD, SIZE_T, PTR, SIZE_T, PTR, PTR)
    delete = api(kernel, "DeleteProcThreadAttributeList", None, PTR)
    start = api(kernel, "CreateProcessW", w.BOOL, w.LPCWSTR, w.LPWSTR, PTR, PTR, w.BOOL,
                DWORD, PTR, w.LPCWSTR, c.POINTER(StartupInfoEx), c.POINTER(ProcessInfo))
    assign = api(kernel, "AssignProcessToJobObject", w.BOOL, HANDLE, HANDLE)
    resume = api(kernel, "ResumeThread", DWORD, HANDLE)
    terminate = api(kernel, "TerminateProcess", w.BOOL, HANDLE, DWORD)
    wait = api(kernel, "WaitForSingleObject", DWORD, HANDLE, DWORD)
    get_exit = api(kernel, "GetExitCodeProcess", w.BOOL, HANDLE, c.POINTER(DWORD))

    job = check(create_job(None, None))
    try:
        limits = ExtendedJobLimits()
        # ACTIVE_PROCESS | JOB_MEMORY | KILL_ON_JOB_CLOSE
        limits.basic.flags = 0x8 | 0x200 | 0x2000
        limits.basic.processes = 1
        limits.job_memory = 1024 * 1024 * 1024
        check(set_job(job, 9, c.byref(limits), c.sizeof(limits)))  # JobObjectExtendedLimitInformation

        # Only the three redirected standard streams may cross the boundary.
        handles = (HANDLE * 3)(*(msvcrt.get_osfhandle(fd) for fd in (0, 1, 2)))
        for handle in handles:
            os.set_handle_inheritable(handle, True)
        attributes = [
            (0x20002, handles),                      # PROC_THREAD_ATTRIBUTE_HANDLE_LIST
            (0x20009, SecurityCapabilities(sid)),    # PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES
        ]
        # Pass the AppContainer its own paths and no host profile environment.
        env = {name: os.environ[name] for name in (
            "SystemRoot", "WINDIR", "OPENBLAS_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OMP_NUM_THREADS",
            "SANDBOX_INPUT_DIR", "SANDBOX_OUTPUT_DIR", "MPLCONFIGDIR", "MPLBACKEND",
        ) if name in os.environ}
        env.update({name: os.getcwd() for name in ("LOCALAPPDATA", "TEMP", "TMP", "USERPROFILE")})
        environment = c.create_unicode_buffer(
            "\0".join(f"{key}={env[key]}" for key in sorted(env, key=str.upper)) + "\0"
        )
        size = SIZE_T()
        init(None, len(attributes), 0, c.byref(size))
        entries = c.create_string_buffer(size.value)
        check(init(entries, len(attributes), 0, c.byref(size)))
        try:
            for key, value in attributes:
                check(update(entries, 0, key, c.byref(value), c.sizeof(value), None, None))
            info = StartupInfoEx(size=c.sizeof(StartupInfoEx), flags=0x100,  # STARTF_USESTDHANDLES
                                 stdin=handles[0], stdout=handles[1], stderr=handles[2],
                                 attributes=c.cast(entries, PTR))
            process = ProcessInfo()
            cmd = c.create_unicode_buffer(subprocess.list2cmdline([sys.executable, *arguments]))
            # EXTENDED_STARTUPINFO_PRESENT | CREATE_SUSPENDED | CREATE_UNICODE_ENVIRONMENT
            flags = 0x80000 | 0x4 | 0x400 | subprocess.CREATE_NO_WINDOW
            check(start(sys.executable, cmd, None, None, True, flags, environment, None,
                        c.byref(info), c.byref(process)))
        finally:
            delete(entries)
        try:
            # Some Windows hosts reject JOB_LIST with SECURITY_CAPABILITIES. The main
            # thread stays suspended until the job has been assigned successfully.
            check(assign(job, process.process))
            if resume(process.thread) == 0xffffffff:
                raise c.WinError(c.get_last_error())
            if wait(process.process, 0xffffffff) != 0:
                raise c.WinError(c.get_last_error())
            code = DWORD()
            check(get_exit(process.process, c.byref(code)))
            return code.value
        except OSError:
            terminate(process.process, 1)
            raise
        finally:
            close(process.thread)
            close(process.process)
    finally:
        close(job)


def main():
    action, name, *arguments = sys.argv[1:]
    if action not in ("prepare", "run"):
        raise ValueError("Invalid launcher action")
    sid = container_sid(name, create=action == "prepare")
    try:
        if action == "prepare":
            set_directory_access(arguments[0], sid)
            return 0
        ro_dirs = []
        rw_dirs = []
        idx = 0
        while idx < len(arguments):
            token = arguments[idx]
            if token == "--":
                idx += 1
                break
            if token == "--ro" and idx + 1 < len(arguments):
                ro_dirs.append(arguments[idx + 1])
                idx += 2
                continue
            if token == "--rw" and idx + 1 < len(arguments):
                rw_dirs.append(arguments[idx + 1])
                idx += 2
                continue
            break
        python_args = arguments[idx:]
        set_directory_access(os.getcwd(), sid, writable=True)
        for directory in ro_dirs:
            set_directory_access(directory, sid, writable=False)
        for directory in rw_dirs:
            set_directory_access(directory, sid, writable=True)
        return launch(sid, python_args)
    finally:
        api(advapi, "FreeSid", PTR, PTR)(sid)


if __name__ == "__main__":
    try:
        result = main()
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(f"AppContainer: {error}", file=sys.stderr)
        result = 125  # Report launcher failures separately from Python errors.
    sys.exit(result)
