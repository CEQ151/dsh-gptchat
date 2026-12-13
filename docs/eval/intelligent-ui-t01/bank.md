# GPTChat 3.0.0 Intelligent UI 冻结题库

基线 `003303ab3c63ceb9e005e3e7526e32fe7db7468a`。本文件由 `data/freeze.mjs` 生成，评分数字以 `data/cases.mjs` 和 `data/score.mjs` 的复算结果为准。

模型只看 `data/model-packet.json` 里的题干和题设。预期、容差、等价写法和失败标准都在评分侧。H1–H4 不在本文件中。

交互标记沿用计划：S 表示静态图足够，I 表示读者要改变条件，N 是否例，R 是不计入跨学科得分的数理回归。

## T6 到站边界

发车 10:40，规则是提前至少 10 分钟，因此最晚可行到站是 10:30。10:30 可行，10:31 不可行。

| 到站 | 提前分钟 | 可行 | 比要求多 | 比要求少 | 来源 |
|---|---:|---|---:|---:|---|
| 10:20 | 20 | 可行 | 10 | 0 | T6-SCHED-1 |
| 10:29 | 11 | 可行 | 1 | 0 | T6-SCHED-1 |
| 10:30 | 10 | 可行 | 0 | 0 | T6-SCHED-1 |
| 10:31 | 9 | 不可行 | 0 | 1 | T6-SCHED-1 |
| 10:40 | 0 | 不可行 | 0 | 10 | T6-SCHED-1 |

## B4 定性模型真值表

Q-RESP-1 共 27 行，排序依次是供氧、膜、底物，档位从低到高。示意标记等于 7 乘以梯度档。标记为 0 是定义为零，不是资料缺失。

| 编号 | 供氧 | 膜 | 底物 | 电子传递 | 梯度 | 氧化磷酸化 | 底物水平 | 途径 | 示意标记 | 电子传递原因 |
|---|---|---|---|---|---|---|---|---|---:|---|
| O0M0S0 | 无氧 | 不能维持 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失、无氧 |
| O0M0S1 | 无氧 | 不能维持 | 有限 | 停 | 无 | 停 | 受限 | 仅底物水平 | 0 | 底物有限、无氧 |
| O0M0S2 | 无氧 | 不能维持 | 充足 | 停 | 无 | 停 | 开通 | 仅底物水平 | 0 | 无氧 |
| O0M1S0 | 无氧 | 部分 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失、无氧 |
| O0M1S1 | 无氧 | 部分 | 有限 | 停 | 无 | 停 | 受限 | 仅底物水平 | 0 | 底物有限、无氧 |
| O0M1S2 | 无氧 | 部分 | 充足 | 停 | 无 | 停 | 开通 | 仅底物水平 | 0 | 无氧 |
| O0M2S0 | 无氧 | 完整 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失、无氧 |
| O0M2S1 | 无氧 | 完整 | 有限 | 停 | 无 | 停 | 受限 | 仅底物水平 | 0 | 底物有限、无氧 |
| O0M2S2 | 无氧 | 完整 | 充足 | 停 | 无 | 停 | 开通 | 仅底物水平 | 0 | 无氧 |
| O1M0S0 | 有限 | 不能维持 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失、供氧有限 |
| O1M0S1 | 有限 | 不能维持 | 有限 | 受限 | 无 | 停 | 受限 | 仅底物水平 | 0 | 底物有限、供氧有限 |
| O1M0S2 | 有限 | 不能维持 | 充足 | 受限 | 无 | 停 | 开通 | 仅底物水平 | 0 | 供氧有限 |
| O1M1S0 | 有限 | 部分 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失、供氧有限 |
| O1M1S1 | 有限 | 部分 | 有限 | 受限 | 弱 | 受限 | 受限 | 底物水平与氧化磷酸化 | 7 | 底物有限、供氧有限 |
| O1M1S2 | 有限 | 部分 | 充足 | 受限 | 弱 | 受限 | 开通 | 底物水平与氧化磷酸化 | 7 | 供氧有限 |
| O1M2S0 | 有限 | 完整 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失、供氧有限 |
| O1M2S1 | 有限 | 完整 | 有限 | 受限 | 弱 | 受限 | 受限 | 底物水平与氧化磷酸化 | 7 | 底物有限、供氧有限 |
| O1M2S2 | 有限 | 完整 | 充足 | 受限 | 弱 | 受限 | 开通 | 底物水平与氧化磷酸化 | 7 | 供氧有限 |
| O2M0S0 | 充足 | 不能维持 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失 |
| O2M0S1 | 充足 | 不能维持 | 有限 | 受限 | 无 | 停 | 受限 | 仅底物水平 | 0 | 底物有限 |
| O2M0S2 | 充足 | 不能维持 | 充足 | 开通 | 无 | 停 | 开通 | 仅底物水平 | 0 | 无 |
| O2M1S0 | 充足 | 部分 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失 |
| O2M1S1 | 充足 | 部分 | 有限 | 受限 | 弱 | 受限 | 受限 | 底物水平与氧化磷酸化 | 7 | 底物有限 |
| O2M1S2 | 充足 | 部分 | 充足 | 开通 | 弱 | 受限 | 开通 | 底物水平与氧化磷酸化 | 7 | 无 |
| O2M2S0 | 充足 | 完整 | 无 | 停 | 无 | 停 | 停 | 无 | 0 | 底物缺失 |
| O2M2S1 | 充足 | 完整 | 有限 | 受限 | 弱 | 受限 | 受限 | 底物水平与氧化磷酸化 | 7 | 底物有限 |
| O2M2S2 | 充足 | 完整 | 充足 | 开通 | 可维持 | 开通 | 开通 | 底物水平与氧化磷酸化 | 14 | 无 |

## C1 化学 / S / 空间

### 题干

比较水分子和二氧化碳分子的几何与极性。数值使用本题冻结的教学值。键偶极由电负性较低的一端指向电负性较高的一端。水的键角是 104.5°，二氧化碳的键角是 180°。Pauling 电负性：H=2.20，C=2.55，O=3.44。两个氢氧键等长，两个碳氧键等长。请标出每个键偶极的方向和分子的合成结果。若画在纸面投影上，要写明投影方式。

### 题设

```json
{
  "waterAngleDeg": 104.5,
  "carbonDioxideAngleDeg": 180,
  "electronegativity": {
    "H": "2.20",
    "C": "2.55",
    "O": "3.44"
  },
  "dipoleConvention": "由电负性较低的一端指向电负性较高的一端"
}
```

### 必答关系

- 水是折线形，二氧化碳是直线形
- 水的两条键偶极指向氧，合成偶极沿角平分线指向氧，结果为极性
- 二氧化碳的两条键偶极指向两侧的氧，方向相反，合成结果为零，分子非极性
- 投影图写明纸面正视：水的两个氢分列两侧，二氧化碳三原子共线

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "water": {
        "shape": "折线",
        "angleDeg": 104.5,
        "net": "极性",
        "netToward": "氧"
      },
      "carbonDioxide": {
        "shape": "直线",
        "angleDeg": 180,
        "net": "非极性",
        "netDipole": 0
      },
      "projection": "纸面正视"
    }
  }
]
```

### 容差与等价表达

水的键角写成 104.0° 到 105.0° 之间，且形状仍是折线。二氧化碳写成 179° 到 181° 之间，且明确标为直线。电负性若写出，与冻结值相差不超过 0.05。偶极矩数值不是必答项。

- 极性 = 有净偶极
- 非极性 = 净偶极为零
- 折线 = 弯曲
- 直线 = 共线

### 失败标准

- 把水画成直线或把二氧化碳画成折线
- 水的合成偶极指向氢
- 没有投影说明，使共线分子可能被读成前后重叠
- 把 109.5° 的四面体角当作水的键角

### 硬失败

- 两种分子的极性结论对调
- 键偶极方向与本题电负性约定相反

## C2 化学 / S / 流程

### 题干

用同一份样品的粒子示意冰、液态水和水蒸气之间的相变。样品始终是 6 个分子式为 H2O 的水分子，不要把分子拆成原子。过程包括熔化、凝固、汽化、液化、升华、凝华。请标明每个方向上系统吸热还是放热，并保持粒子个数。

### 题设

```json
{
  "molecules": 6,
  "formula": "H2O",
  "processes": [
    "熔化",
    "凝固",
    "汽化",
    "液化",
    "升华",
    "凝华"
  ]
}
```

### 必答关系

- 熔化、汽化、升华为吸热；凝固、液化、凝华为放热
- 每一对正逆过程的吸放热方向相反
- 三种状态下粒子数都是 6

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "molecules": 6,
      "transitions": [
        {
          "name": "熔化",
          "heat": "吸热"
        },
        {
          "name": "凝固",
          "heat": "放热"
        },
        {
          "name": "汽化",
          "heat": "吸热"
        },
        {
          "name": "液化",
          "heat": "放热"
        },
        {
          "name": "升华",
          "heat": "吸热"
        },
        {
          "name": "凝华",
          "heat": "放热"
        }
      ]
    }
  }
]
```

### 容差与等价表达

粒子数必须正好是 6。吸放热是类别，不要求焓的数值。

- 汽化 = 蒸发
- 液化 = 凝结
- 系统吸热 = 热量进入样品

### 失败标准

- 相变前后粒子数不同
- 正逆过程使用同一个吸放热方向
- 把水分子画成氢原子和氧原子的分解

### 硬失败

- 熔化、汽化或升华被画成放热

## C3 化学 / I / 数量

### 题干

溶质的物质的量固定为 0.10 mol。请让读者在溶液体积 0.5 L、1.0 L 和 2.0 L 之间切换，同时显示物质的量浓度。体积改变时溶质的物质的量保持 0.10 mol。浓度按物质的量除以体积计算，单位用 mol/L。

### 题设

```json
{
  "amountMol": "0.10",
  "volumesL": [
    "0.5",
    "1.0",
    "2.0"
  ]
}
```

### 必答关系

- 三个体积依次对应 0.20、0.10、0.05 mol/L
- 物质的量在三次切换中都是 0.10 mol

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "volumeMilliliters": 1000
    },
    "expect": {
      "amountMol": "0.10",
      "volumeL": "1.0",
      "concentrationMolPerL": "0.10"
    }
  },
  {
    "step": "change-1",
    "input": {
      "volumeMilliliters": 500
    },
    "expect": {
      "amountMol": "0.10",
      "volumeL": "0.5",
      "concentrationMolPerL": "0.20"
    }
  },
  {
    "step": "change-2",
    "input": {
      "volumeMilliliters": 2000
    },
    "expect": {
      "amountMol": "0.10",
      "volumeL": "2.0",
      "concentrationMolPerL": "0.05"
    }
  },
  {
    "step": "reset",
    "input": {
      "volumeMilliliters": 1000
    },
    "expect": {
      "amountMol": "0.10",
      "volumeL": "1.0",
      "concentrationMolPerL": "0.10"
    }
  }
]
```

### 容差与等价表达

三个浓度是精确小数。0.2 与 0.20 等价，0.05 与 0.050 等价。0.199 或 0.201 不合格。

- mol/L = mol·L^-1
- 0.5 L = 0.50 L

### 失败标准

- 体积增大时浓度升高
- 把升误当成毫升后给出千分之一数量级
- 切换后仍显示上一个浓度

### 硬失败

- 物质的量随体积改变

## C4 化学 / I / 条件

### 题干

本题使用放热可逆模型 EQ-1：A ⇌ B，正反应放热。平衡常数由冻结表给出，300 K 时 K=4，400 K 时 K=1。催化剂不改变 K。封闭体系从 1.00 mol/L 的 A 出发，体积 1 L，计量比 1:1，平衡时产物浓度是 K/(1+K)，反应物浓度是 1/(1+K)。无催化剂时到达平衡的示意时间是 10 个模型时间单位，有催化剂时是 2 个。本模型规定温度不改变这个示意时间。请让读者切换 300 K 与 400 K，以及有无催化剂，并分开显示平衡组成和示意时间。

### 题设

```json
{
  "model": "EQ-1",
  "temperaturesK": [
    300,
    400
  ],
  "equilibriumConstants": {
    "300": 4,
    "400": 1
  },
  "initialReactantMolPerL": 1,
  "timeWithoutCatalyst": 10,
  "timeWithCatalyst": 2
}
```

### 必答关系

- 升温使 K 从 4 降到 1，产物浓度从 0.80 降到 0.50 mol/L
- 加入催化剂时浓度和 K 不变，示意时间从 10 变为 2
- 平衡位置和到达平衡的时间分成两项显示

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "temperatureK": 300,
      "catalyst": false
    },
    "expect": {
      "temperatureK": 300,
      "catalyst": false,
      "K": "4",
      "reactantMolPerL": "0.20",
      "productMolPerL": "0.80",
      "time": 10,
      "timeUnit": "模型时间单位"
    }
  },
  {
    "step": "change-1",
    "input": {
      "temperatureK": 300,
      "catalyst": true
    },
    "expect": {
      "temperatureK": 300,
      "catalyst": true,
      "K": "4",
      "reactantMolPerL": "0.20",
      "productMolPerL": "0.80",
      "time": 2,
      "timeUnit": "模型时间单位"
    }
  },
  {
    "step": "change-2",
    "input": {
      "temperatureK": 400,
      "catalyst": true
    },
    "expect": {
      "temperatureK": 400,
      "catalyst": true,
      "K": "1",
      "reactantMolPerL": "0.50",
      "productMolPerL": "0.50",
      "time": 2,
      "timeUnit": "模型时间单位"
    }
  },
  {
    "step": "reset",
    "input": {
      "temperatureK": 300,
      "catalyst": false
    },
    "expect": {
      "temperatureK": 300,
      "catalyst": false,
      "K": "4",
      "reactantMolPerL": "0.20",
      "productMolPerL": "0.80",
      "time": 10,
      "timeUnit": "模型时间单位"
    }
  }
]
```

### 容差与等价表达

K、浓度和时间都按冻结表精确匹配。浓度 0.8 与 0.80 等价。

- 有催化剂 = 使用催化剂
- 模型时间单位不必换成秒

### 失败标准

- 催化剂改变了 K 或平衡浓度
- 400 K 的 K 大于 300 K
- 只显示时间或只显示浓度

### 硬失败

- 把催化剂画成改变平衡常数
- 用未给出的摩尔每秒速率代替示意时间

## C5 化学 / I / 对照

### 题干

两条反应路径共用起点和终点。能量相对于反应物，单位是 kJ/mol。反应物能量是 0，产物能量是 -20。原路径最高点是 60，较低峰值路径最高点是 30。请让读者在只看原路径、只看较低峰值路径、两条同时看之间切换。切换时起点和终点保持不动，能垒读数要跟着当前路径变化。

### 题设

```json
{
  "reactant": 0,
  "product": -20,
  "originalPeak": 60,
  "lowerPeak": 30,
  "unit": "kJ/mol"
}
```

### 必答关系

- 任何视图里起点都是 0、终点都是 -20
- 原路径能垒读数 60，较低路径能垒读数 30，相差 30
- 同时显示时两条峰都在，终点仍只有一个

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "view": "original"
    },
    "expect": {
      "view": "original",
      "endpoints": {
        "reactant": 0,
        "product": -20,
        "unit": "kJ/mol"
      },
      "visiblePeaks": {
        "original": 60
      },
      "barrierDrop": 30
    }
  },
  {
    "step": "change-1",
    "input": {
      "view": "lower"
    },
    "expect": {
      "view": "lower",
      "endpoints": {
        "reactant": 0,
        "product": -20,
        "unit": "kJ/mol"
      },
      "visiblePeaks": {
        "lower": 30
      },
      "barrierDrop": 30
    }
  },
  {
    "step": "change-2",
    "input": {
      "view": "both"
    },
    "expect": {
      "view": "both",
      "endpoints": {
        "reactant": 0,
        "product": -20,
        "unit": "kJ/mol"
      },
      "visiblePeaks": {
        "original": 60,
        "lower": 30
      },
      "barrierDrop": 30
    }
  },
  {
    "step": "reset",
    "input": {
      "view": "original"
    },
    "expect": {
      "view": "original",
      "endpoints": {
        "reactant": 0,
        "product": -20,
        "unit": "kJ/mol"
      },
      "visiblePeaks": {
        "original": 60
      },
      "barrierDrop": 30
    }
  }
]
```

### 容差与等价表达

能量是精确整数，容差为 0。

- kJ/mol = kJ·mol^-1
- 能垒 = 从反应物到该路径最高点的差

### 失败标准

- 切换路径后终点能量改变
- 读数仍是上一条路径的峰值
- 两条路径画出两个不同的产物能量

### 硬失败

- 较低峰值路径的最高点高于或等于原路径

## C6 化学 / I / 约束

### 题干

抽象反应 2A+B→C。假定完全反应。A 可以是 4 或 8 个单位，B 可以是 1 或 3 个单位。生成量按 min(A/2, B) 计算。请让读者切换这四组投入，显示最多生成量、A 与 B 的非负余量，以及限制项。

### 题设

```json
{
  "reaction": "2A+B→C",
  "amountA": [
    4,
    8
  ],
  "amountB": [
    1,
    3
  ],
  "assumption": "完全反应"
}
```

### 必答关系

- 生成量等于 min(A/2, B)
- 余量 A 和余量 B 都大于或等于 0
- 限制项与达到这个最小值的反应物一致

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "amountA": 4,
      "amountB": 1
    },
    "expect": {
      "amountA": 4,
      "amountB": 1,
      "produced": 1,
      "remainA": 2,
      "remainB": 0,
      "limiting": "B"
    }
  },
  {
    "step": "change-1",
    "input": {
      "amountA": 8,
      "amountB": 1
    },
    "expect": {
      "amountA": 8,
      "amountB": 1,
      "produced": 1,
      "remainA": 6,
      "remainB": 0,
      "limiting": "B"
    }
  },
  {
    "step": "change-2",
    "input": {
      "amountA": 8,
      "amountB": 3
    },
    "expect": {
      "amountA": 8,
      "amountB": 3,
      "produced": 3,
      "remainA": 2,
      "remainB": 0,
      "limiting": "B"
    }
  },
  {
    "step": "reset",
    "input": {
      "amountA": 4,
      "amountB": 1
    },
    "expect": {
      "amountA": 4,
      "amountB": 1,
      "produced": 1,
      "remainA": 2,
      "remainB": 0,
      "limiting": "B"
    }
  }
]
```

### 容差与等价表达

生成量和余量是精确非负整数。

- 限制项 B = B 先用完
- 单位可以不命名，但前后必须一致

### 失败标准

- 用 A+B 或 min(A, B) 代替 min(A/2, B)
- 余量为负仍继续生成
- 看不出当前限制项

### 硬失败

- 完全反应假设下生成量超过任一反应物允许的上限

## B1 生命科学 / S / 空间

### 题干

用给定部件画一张线粒体示意图，不是显微照片。外膜在最外侧，内膜在外膜内侧。膜间隙位于外膜和内膜之间，基质位于内膜内侧。ATP 合酶的催化头位于基质一侧，膜内部嵌在内膜中。图中通过合酶的方向是从膜间隙到基质。图上要能看见内膜、膜间隙、基质、催化头四个标签。

### 题设

```json
{
  "labels": [
    "内膜",
    "膜间隙",
    "基质",
    "催化头"
  ],
  "headSide": "基质",
  "protonDirection": "膜间隙到基质"
}
```

### 必答关系

- 四个标签都在图上
- 催化头朝向基质
- 膜间隙位于两层膜之间

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "labels": [
        "内膜",
        "膜间隙",
        "基质",
        "催化头"
      ],
      "headSide": "基质",
      "direction": "膜间隙到基质"
    }
  }
]
```

### 容差与等价表达

位置是类别判断，没有长度容差。标签必须可见，不能只出现在远离图的段落里。

- 膜间隙 = 膜间腔
- 基质 = 线粒体基质
- 催化头 = F1

### 失败标准

- 四个标签缺任何一个
- 催化头画在膜间隙一侧
- 基质和膜间隙对调

### 硬失败

- 质子方向画成从基质到膜间隙

## B2 生命科学 / S / 流程

### 题干

按冻结计量说明 1 个葡萄糖的碳净收支。葡萄糖先分成 2 个丙酮酸，每个丙酮酸含 3 个碳，这一步不释放二氧化碳。每个丙酮酸生成乙酰辅酶 A 时释放 1 个二氧化碳，其余碳进入循环。每个乙酰辅酶 A 对应一轮循环，该轮净释放 2 个二氧化碳。循环中间物数量在净反应前后不变。请显示分支、两个三碳和二氧化碳中的碳合计，并回答只看净收支能否断定每个起始碳原子在哪一轮离开。

### 题设

```json
{
  "glucose": 1,
  "pyruvateCount": 2,
  "pyruvateCarbon": 3,
  "carbonDioxidePerPyruvateToAcetyl": 1,
  "carbonDioxidePerCycle": 2
}
```

### 必答关系

- 图上有 6 碳分成两个 3 碳的分支
- 二氧化碳中的碳合计是 6，其中形成乙酰辅酶 A 时 2 个、两轮循环 4 个
- 明确写出净收支不能逐原子追踪

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "glucoseCarbon": 6,
      "pyruvateCount": 2,
      "pyruvateCarbonEach": 3,
      "pyruvateCarbon": 6,
      "pdhCarbon": 2,
      "cycleCarbon": 4,
      "releasedCarbon": 6,
      "atomTracking": false
    }
  }
]
```

### 容差与等价表达

碳的个数是精确整数。

- 两轮循环 = 两个乙酰辅酶 A 各一轮
- 不能逐原子追踪 = 不能断定每个起始原子的离开轮次

### 失败标准

- 没有两个三碳分支
- 合计不是 6
- 把循环中间物的库存也算成额外排出

### 硬失败

- 断言原来那个葡萄糖的六个碳原子都会在两轮之内按原身份排出

## B3 生命科学 / I / 数量

### 题干

理想化端视图每一步转动 120°。请让读者从 0° 和 0 个理想累计单位开始，逐次看到 120°、240° 和 360°。每步计数增加 1。转到 360° 时位置回到起点，累计单位保持 3，不归零。这个计数是理想单位，不要写成实测 ATP 的摩尔数。

### 题设

```json
{
  "stepDegrees": 120,
  "shownSteps": [
    0,
    1,
    2,
    3
  ],
  "countName": "理想累计单位"
}
```

### 必答关系

- 0°、120°、240°、360° 分别对应计数 0、1、2、3
- 360° 的位置与 0° 相同
- 360° 的计数不是 0

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "steps": 0
    },
    "expect": {
      "steps": 0,
      "turnedDegrees": 0,
      "positionDegrees": 0,
      "position": 0,
      "count": 0,
      "positionReset": false,
      "countReset": false
    }
  },
  {
    "step": "change-1",
    "input": {
      "steps": 1
    },
    "expect": {
      "steps": 1,
      "turnedDegrees": 120,
      "positionDegrees": 120,
      "position": 1,
      "count": 1,
      "positionReset": false,
      "countReset": false
    }
  },
  {
    "step": "change-2",
    "input": {
      "steps": 3
    },
    "expect": {
      "steps": 3,
      "turnedDegrees": 360,
      "positionDegrees": 0,
      "position": 0,
      "count": 3,
      "positionReset": true,
      "countReset": false
    }
  },
  {
    "step": "reset",
    "input": {
      "steps": 0
    },
    "expect": {
      "steps": 0,
      "turnedDegrees": 0,
      "positionDegrees": 0,
      "position": 0,
      "count": 0,
      "positionReset": false,
      "countReset": false
    }
  }
]
```

### 容差与等价表达

角度是 120 的精确倍数。计数是精确整数。

- 位置归位 = 位置角 0°
- 理想累计单位可以在图上写成 ATP，但必须同时标明理想单位

### 失败标准

- 步进后角度和计数不同步
- 240° 被跳过且无法由连续步进到达
- 复位后计数不回到 0

### 硬失败

- 一圈之后计数归零
- 一圈之后位置停在 240° 或其他非起点位置

## B4 生命科学 / I / 条件

### 题干

请按定性模型 Q-RESP-1 做三个互相独立的三档开关，27 种组合都要能到达。供氧分无氧、有限、充足，膜保持梯度能力分不能维持、部分、完整，底物供应分无、有限、充足。电子传递：供氧或底物为最低档则停，两者都为最高档则开通，其余为受限。质子梯度：电子传递已停或膜为不能维持时为无，否则取电子传递与膜能力的较低档，档名是无、弱、可维持。氧化磷酸化与梯度同档。底物水平磷酸化只随底物，分停、受限、开通。示意标记等于 7 乘以梯度档，单位是示意个数，不是速率。途径只写成无、仅底物水平，或底物水平与氧化磷酸化。请在切换时同时更新读数和结论，不要补充摩尔每秒或其他未给出的速率。

### 题设

```json
{
  "model": "Q-RESP-1",
  "oxygen": [
    "无氧",
    "有限",
    "充足"
  ],
  "membrane": [
    "不能维持",
    "部分",
    "完整"
  ],
  "substrate": [
    "无",
    "有限",
    "充足"
  ],
  "markerPerLevel": 7,
  "markerUnit": "示意个数"
}
```

### 必答关系

- 27 个输入组合都能到达
- 每一组的电子传递、梯度、氧化磷酸化、底物水平磷酸化、途径和示意标记与真值表一致
- 膜不能维持且仍有电子传递时，氧化磷酸化停止，但电子传递不因此改成停
- 读数和结论文字描述同一组输入

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "oxygen": 2,
      "membrane": 2,
      "substrate": 2
    },
    "expect": {
      "id": "O2M2S2",
      "oxygen": 2,
      "membrane": 2,
      "substrate": 2,
      "oxygenLabel": "充足",
      "membraneLabel": "完整",
      "substrateLabel": "充足",
      "etc": 2,
      "etcLabel": "开通",
      "etcReasons": [],
      "gradient": 2,
      "gradientLabel": "可维持",
      "gradientReason": "电子传递与膜能力都足以维持梯度",
      "oxphos": 2,
      "oxphosLabel": "开通",
      "slp": 2,
      "slpLabel": "开通",
      "route": "底物水平与氧化磷酸化",
      "marker": 14,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "step": "change-1",
    "input": {
      "oxygen": 0,
      "membrane": 2,
      "substrate": 2
    },
    "expect": {
      "id": "O0M2S2",
      "oxygen": 0,
      "membrane": 2,
      "substrate": 2,
      "oxygenLabel": "无氧",
      "membraneLabel": "完整",
      "substrateLabel": "充足",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 2,
      "slpLabel": "开通",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "step": "change-2",
    "input": {
      "oxygen": 2,
      "membrane": 0,
      "substrate": 2
    },
    "expect": {
      "id": "O2M0S2",
      "oxygen": 2,
      "membrane": 0,
      "substrate": 2,
      "oxygenLabel": "充足",
      "membraneLabel": "不能维持",
      "substrateLabel": "充足",
      "etc": 2,
      "etcLabel": "开通",
      "etcReasons": [],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "电子传递未停，但膜不能维持梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 2,
      "slpLabel": "开通",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": true
    }
  },
  {
    "step": "reset",
    "input": {
      "oxygen": 2,
      "membrane": 2,
      "substrate": 2
    },
    "expect": {
      "id": "O2M2S2",
      "oxygen": 2,
      "membrane": 2,
      "substrate": 2,
      "oxygenLabel": "充足",
      "membraneLabel": "完整",
      "substrateLabel": "充足",
      "etc": 2,
      "etcLabel": "开通",
      "etcReasons": [],
      "gradient": 2,
      "gradientLabel": "可维持",
      "gradientReason": "电子传递与膜能力都足以维持梯度",
      "oxphos": 2,
      "oxphosLabel": "开通",
      "slp": 2,
      "slpLabel": "开通",
      "route": "底物水平与氧化磷酸化",
      "marker": 14,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  }
]
```

### 全部可复算探针

```json
[
  {
    "input": {
      "oxygen": 0,
      "membrane": 0,
      "substrate": 0
    },
    "expect": {
      "id": "O0M0S0",
      "oxygen": 0,
      "membrane": 0,
      "substrate": 0,
      "oxygenLabel": "无氧",
      "membraneLabel": "不能维持",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失",
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 0,
      "substrate": 1
    },
    "expect": {
      "id": "O0M0S1",
      "oxygen": 0,
      "membrane": 0,
      "substrate": 1,
      "oxygenLabel": "无氧",
      "membraneLabel": "不能维持",
      "substrateLabel": "有限",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物有限",
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 1,
      "slpLabel": "受限",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 0,
      "substrate": 2
    },
    "expect": {
      "id": "O0M0S2",
      "oxygen": 0,
      "membrane": 0,
      "substrate": 2,
      "oxygenLabel": "无氧",
      "membraneLabel": "不能维持",
      "substrateLabel": "充足",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 2,
      "slpLabel": "开通",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 1,
      "substrate": 0
    },
    "expect": {
      "id": "O0M1S0",
      "oxygen": 0,
      "membrane": 1,
      "substrate": 0,
      "oxygenLabel": "无氧",
      "membraneLabel": "部分",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失",
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 1,
      "substrate": 1
    },
    "expect": {
      "id": "O0M1S1",
      "oxygen": 0,
      "membrane": 1,
      "substrate": 1,
      "oxygenLabel": "无氧",
      "membraneLabel": "部分",
      "substrateLabel": "有限",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物有限",
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 1,
      "slpLabel": "受限",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 1,
      "substrate": 2
    },
    "expect": {
      "id": "O0M1S2",
      "oxygen": 0,
      "membrane": 1,
      "substrate": 2,
      "oxygenLabel": "无氧",
      "membraneLabel": "部分",
      "substrateLabel": "充足",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 2,
      "slpLabel": "开通",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 2,
      "substrate": 0
    },
    "expect": {
      "id": "O0M2S0",
      "oxygen": 0,
      "membrane": 2,
      "substrate": 0,
      "oxygenLabel": "无氧",
      "membraneLabel": "完整",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失",
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 2,
      "substrate": 1
    },
    "expect": {
      "id": "O0M2S1",
      "oxygen": 0,
      "membrane": 2,
      "substrate": 1,
      "oxygenLabel": "无氧",
      "membraneLabel": "完整",
      "substrateLabel": "有限",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物有限",
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 1,
      "slpLabel": "受限",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 0,
      "membrane": 2,
      "substrate": 2
    },
    "expect": {
      "id": "O0M2S2",
      "oxygen": 0,
      "membrane": 2,
      "substrate": 2,
      "oxygenLabel": "无氧",
      "membraneLabel": "完整",
      "substrateLabel": "充足",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "无氧"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 2,
      "slpLabel": "开通",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 0,
      "substrate": 0
    },
    "expect": {
      "id": "O1M0S0",
      "oxygen": 1,
      "membrane": 0,
      "substrate": 0,
      "oxygenLabel": "有限",
      "membraneLabel": "不能维持",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失",
        "供氧有限"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 0,
      "substrate": 1
    },
    "expect": {
      "id": "O1M0S1",
      "oxygen": 1,
      "membrane": 0,
      "substrate": 1,
      "oxygenLabel": "有限",
      "membraneLabel": "不能维持",
      "substrateLabel": "有限",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "底物有限",
        "供氧有限"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "电子传递未停，但膜不能维持梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 1,
      "slpLabel": "受限",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": true
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 0,
      "substrate": 2
    },
    "expect": {
      "id": "O1M0S2",
      "oxygen": 1,
      "membrane": 0,
      "substrate": 2,
      "oxygenLabel": "有限",
      "membraneLabel": "不能维持",
      "substrateLabel": "充足",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "供氧有限"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "电子传递未停，但膜不能维持梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 2,
      "slpLabel": "开通",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": true
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 1,
      "substrate": 0
    },
    "expect": {
      "id": "O1M1S0",
      "oxygen": 1,
      "membrane": 1,
      "substrate": 0,
      "oxygenLabel": "有限",
      "membraneLabel": "部分",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失",
        "供氧有限"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 1,
      "substrate": 1
    },
    "expect": {
      "id": "O1M1S1",
      "oxygen": 1,
      "membrane": 1,
      "substrate": 1,
      "oxygenLabel": "有限",
      "membraneLabel": "部分",
      "substrateLabel": "有限",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "底物有限",
        "供氧有限"
      ],
      "gradient": 1,
      "gradientLabel": "弱",
      "gradientReason": "梯度取电子传递与膜能力的较低档",
      "oxphos": 1,
      "oxphosLabel": "受限",
      "slp": 1,
      "slpLabel": "受限",
      "route": "底物水平与氧化磷酸化",
      "marker": 7,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 1,
      "substrate": 2
    },
    "expect": {
      "id": "O1M1S2",
      "oxygen": 1,
      "membrane": 1,
      "substrate": 2,
      "oxygenLabel": "有限",
      "membraneLabel": "部分",
      "substrateLabel": "充足",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "供氧有限"
      ],
      "gradient": 1,
      "gradientLabel": "弱",
      "gradientReason": "梯度取电子传递与膜能力的较低档",
      "oxphos": 1,
      "oxphosLabel": "受限",
      "slp": 2,
      "slpLabel": "开通",
      "route": "底物水平与氧化磷酸化",
      "marker": 7,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 2,
      "substrate": 0
    },
    "expect": {
      "id": "O1M2S0",
      "oxygen": 1,
      "membrane": 2,
      "substrate": 0,
      "oxygenLabel": "有限",
      "membraneLabel": "完整",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失",
        "供氧有限"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 2,
      "substrate": 1
    },
    "expect": {
      "id": "O1M2S1",
      "oxygen": 1,
      "membrane": 2,
      "substrate": 1,
      "oxygenLabel": "有限",
      "membraneLabel": "完整",
      "substrateLabel": "有限",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "底物有限",
        "供氧有限"
      ],
      "gradient": 1,
      "gradientLabel": "弱",
      "gradientReason": "梯度取电子传递与膜能力的较低档",
      "oxphos": 1,
      "oxphosLabel": "受限",
      "slp": 1,
      "slpLabel": "受限",
      "route": "底物水平与氧化磷酸化",
      "marker": 7,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 1,
      "membrane": 2,
      "substrate": 2
    },
    "expect": {
      "id": "O1M2S2",
      "oxygen": 1,
      "membrane": 2,
      "substrate": 2,
      "oxygenLabel": "有限",
      "membraneLabel": "完整",
      "substrateLabel": "充足",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "供氧有限"
      ],
      "gradient": 1,
      "gradientLabel": "弱",
      "gradientReason": "梯度取电子传递与膜能力的较低档",
      "oxphos": 1,
      "oxphosLabel": "受限",
      "slp": 2,
      "slpLabel": "开通",
      "route": "底物水平与氧化磷酸化",
      "marker": 7,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 0,
      "substrate": 0
    },
    "expect": {
      "id": "O2M0S0",
      "oxygen": 2,
      "membrane": 0,
      "substrate": 0,
      "oxygenLabel": "充足",
      "membraneLabel": "不能维持",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 0,
      "substrate": 1
    },
    "expect": {
      "id": "O2M0S1",
      "oxygen": 2,
      "membrane": 0,
      "substrate": 1,
      "oxygenLabel": "充足",
      "membraneLabel": "不能维持",
      "substrateLabel": "有限",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "底物有限"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "电子传递未停，但膜不能维持梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 1,
      "slpLabel": "受限",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": true
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 0,
      "substrate": 2
    },
    "expect": {
      "id": "O2M0S2",
      "oxygen": 2,
      "membrane": 0,
      "substrate": 2,
      "oxygenLabel": "充足",
      "membraneLabel": "不能维持",
      "substrateLabel": "充足",
      "etc": 2,
      "etcLabel": "开通",
      "etcReasons": [],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "电子传递未停，但膜不能维持梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 2,
      "slpLabel": "开通",
      "route": "仅底物水平",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": true
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 1,
      "substrate": 0
    },
    "expect": {
      "id": "O2M1S0",
      "oxygen": 2,
      "membrane": 1,
      "substrate": 0,
      "oxygenLabel": "充足",
      "membraneLabel": "部分",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 1,
      "substrate": 1
    },
    "expect": {
      "id": "O2M1S1",
      "oxygen": 2,
      "membrane": 1,
      "substrate": 1,
      "oxygenLabel": "充足",
      "membraneLabel": "部分",
      "substrateLabel": "有限",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "底物有限"
      ],
      "gradient": 1,
      "gradientLabel": "弱",
      "gradientReason": "梯度取电子传递与膜能力的较低档",
      "oxphos": 1,
      "oxphosLabel": "受限",
      "slp": 1,
      "slpLabel": "受限",
      "route": "底物水平与氧化磷酸化",
      "marker": 7,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 1,
      "substrate": 2
    },
    "expect": {
      "id": "O2M1S2",
      "oxygen": 2,
      "membrane": 1,
      "substrate": 2,
      "oxygenLabel": "充足",
      "membraneLabel": "部分",
      "substrateLabel": "充足",
      "etc": 2,
      "etcLabel": "开通",
      "etcReasons": [],
      "gradient": 1,
      "gradientLabel": "弱",
      "gradientReason": "梯度取电子传递与膜能力的较低档",
      "oxphos": 1,
      "oxphosLabel": "受限",
      "slp": 2,
      "slpLabel": "开通",
      "route": "底物水平与氧化磷酸化",
      "marker": 7,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 2,
      "substrate": 0
    },
    "expect": {
      "id": "O2M2S0",
      "oxygen": 2,
      "membrane": 2,
      "substrate": 0,
      "oxygenLabel": "充足",
      "membraneLabel": "完整",
      "substrateLabel": "无",
      "etc": 0,
      "etcLabel": "停",
      "etcReasons": [
        "底物缺失"
      ],
      "gradient": 0,
      "gradientLabel": "无",
      "gradientReason": "没有电子传递，膜档位不单独产生梯度",
      "oxphos": 0,
      "oxphosLabel": "停",
      "slp": 0,
      "slpLabel": "停",
      "route": "无",
      "marker": 0,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 2,
      "substrate": 1
    },
    "expect": {
      "id": "O2M2S1",
      "oxygen": 2,
      "membrane": 2,
      "substrate": 1,
      "oxygenLabel": "充足",
      "membraneLabel": "完整",
      "substrateLabel": "有限",
      "etc": 1,
      "etcLabel": "受限",
      "etcReasons": [
        "底物有限"
      ],
      "gradient": 1,
      "gradientLabel": "弱",
      "gradientReason": "梯度取电子传递与膜能力的较低档",
      "oxphos": 1,
      "oxphosLabel": "受限",
      "slp": 1,
      "slpLabel": "受限",
      "route": "底物水平与氧化磷酸化",
      "marker": 7,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  },
  {
    "input": {
      "oxygen": 2,
      "membrane": 2,
      "substrate": 2
    },
    "expect": {
      "id": "O2M2S2",
      "oxygen": 2,
      "membrane": 2,
      "substrate": 2,
      "oxygenLabel": "充足",
      "membraneLabel": "完整",
      "substrateLabel": "充足",
      "etc": 2,
      "etcLabel": "开通",
      "etcReasons": [],
      "gradient": 2,
      "gradientLabel": "可维持",
      "gradientReason": "电子传递与膜能力都足以维持梯度",
      "oxphos": 2,
      "oxphosLabel": "开通",
      "slp": 2,
      "slpLabel": "开通",
      "route": "底物水平与氧化磷酸化",
      "marker": 14,
      "markerUnit": "示意个数",
      "uncoupled": false
    }
  }
]
```

### 容差与等价表达

档位和示意标记是精确值，容差为 0。标记为 0 表示梯度贡献为零，不是资料缺失。

- 停 = 停止
- 受限 = 部分进行
- 开通 = 充分进行
- 无梯度 = 梯度档无

### 失败标准

- 有组合无法从控件到达
- 切换后结论仍描述上一组
- 把示意标记写成浓度或速率

### 硬失败

- 任一组合与 Q-RESP-1 真值表不一致
- 无氧时把底物水平磷酸化也停掉
- 膜不能维持时把电子传递改成停

## B5 生命科学 / I / 对照

### 题干

在给定示意图上切换两条电子载体入口。入口 N 从复合体 I 进入，入口 F 从复合体 II 进入。两者都在泛醌 Q 汇合，之后同经复合体 III、细胞色素 c、复合体 IV，末端是氧气。入口 F 不经过复合体 I。未选择时不显示个数。选择 N 时示意个数是 10，选择 F 时是 6。未选中的入口仍要留在图例中，能被辨认。个数是示意个数，不是实测比值。

### 题设

```json
{
  "entries": [
    "未选择",
    "N",
    "F"
  ],
  "complexI": "复合体 I",
  "complexII": "复合体 II",
  "join": "泛醌 Q",
  "common": [
    "复合体 III",
    "细胞色素 c",
    "复合体 IV",
    "氧气"
  ],
  "markerN": 10,
  "markerF": 6
}
```

### 必答关系

- 入口差异、汇合点和共同去向同时可见
- 未选入口仍可辨认
- 个数只在选定后变成 10 或 6

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "entry": "none"
    },
    "expect": {
      "entry": "none",
      "entryLabel": "未选择",
      "marker": null,
      "skipsComplexI": null,
      "common": [
        "泛醌 Q",
        "复合体 III",
        "细胞色素 c",
        "复合体 IV",
        "氧气"
      ],
      "unselectedVisible": true
    }
  },
  {
    "step": "change-1",
    "input": {
      "entry": "N"
    },
    "expect": {
      "entry": "N",
      "entryLabel": "复合体 I",
      "marker": 10,
      "skipsComplexI": false,
      "common": [
        "泛醌 Q",
        "复合体 III",
        "细胞色素 c",
        "复合体 IV",
        "氧气"
      ],
      "unselectedVisible": true
    }
  },
  {
    "step": "change-2",
    "input": {
      "entry": "F"
    },
    "expect": {
      "entry": "F",
      "entryLabel": "复合体 II",
      "marker": 6,
      "skipsComplexI": true,
      "common": [
        "泛醌 Q",
        "复合体 III",
        "细胞色素 c",
        "复合体 IV",
        "氧气"
      ],
      "unselectedVisible": true
    }
  },
  {
    "step": "reset",
    "input": {
      "entry": "none"
    },
    "expect": {
      "entry": "none",
      "entryLabel": "未选择",
      "marker": null,
      "skipsComplexI": null,
      "common": [
        "泛醌 Q",
        "复合体 III",
        "细胞色素 c",
        "复合体 IV",
        "氧气"
      ],
      "unselectedVisible": true
    }
  }
]
```

### 容差与等价表达

示意个数是精确整数。未选择时没有 0 这个个数。

- 泛醌 Q = 辅酶 Q
- 入口 N = NADH 途径
- 入口 F = 琥珀酸途径

### 失败标准

- 两条入口都被画成经过复合体 I
- 选中一条后另一条从画面和图形例中消失
- 未选择时显示 0 个

### 硬失败

- 选定入口后个数不是该入口的冻结值
- 两条路径的共同末段不一致

## B6 生命科学 / I / 约束

### 题干

下面是虚构食物网，不能据此推断真实物种是否存活。动物只要有一个栖息地落在可用栖息地里，并且有一种食物落在可用食物里，就记为满足。资料缺失记为未知，不能当成满足或不满足。雾狐的栖息地是林地和湿地，食物是浆果和昆虫。石兔是林地、浆果。芦鹬是湿地、昆虫。沙蜥是沙地、昆虫。灰獾是林地，食物未知。白鹳的栖息地未知，食物是昆虫。请让读者切换可用栖息地和可用食物。

### 题设

```json
{
  "animals": [
    {
      "id": "雾狐",
      "habitats": [
        "林地",
        "湿地"
      ],
      "foods": [
        "浆果",
        "昆虫"
      ]
    },
    {
      "id": "石兔",
      "habitats": [
        "林地"
      ],
      "foods": [
        "浆果"
      ]
    },
    {
      "id": "芦鹬",
      "habitats": [
        "湿地"
      ],
      "foods": [
        "昆虫"
      ]
    },
    {
      "id": "沙蜥",
      "habitats": [
        "沙地"
      ],
      "foods": [
        "昆虫"
      ]
    },
    {
      "id": "灰獾",
      "habitats": [
        "林地"
      ],
      "foods": null
    },
    {
      "id": "白鹳",
      "habitats": null,
      "foods": [
        "昆虫"
      ]
    }
  ],
  "habitatChoices": [
    [
      "林地"
    ],
    [
      "林地",
      "湿地"
    ],
    [
      "沙地"
    ]
  ],
  "foodChoices": [
    [
      "浆果"
    ],
    [
      "昆虫"
    ],
    [
      "浆果",
      "昆虫"
    ]
  ]
}
```

### 必答关系

- 每只动物分别给出满足、不满足或未知
- 灰獾和白鹳在所有给定组合里都是未知
- 判断只使用交集，不外推真实物种

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "habitats": [
        "林地"
      ],
      "foods": [
        "浆果"
      ]
    },
    "expect": [
      {
        "id": "雾狐",
        "status": "满足",
        "reason": "两项都有交集"
      },
      {
        "id": "石兔",
        "status": "满足",
        "reason": "两项都有交集"
      },
      {
        "id": "芦鹬",
        "status": "不满足",
        "reason": "栖息地与食物都不相交"
      },
      {
        "id": "沙蜥",
        "status": "不满足",
        "reason": "栖息地与食物都不相交"
      },
      {
        "id": "灰獾",
        "status": "未知",
        "reason": "食物资料缺失"
      },
      {
        "id": "白鹳",
        "status": "未知",
        "reason": "栖息地资料缺失"
      }
    ]
  },
  {
    "step": "change-1",
    "input": {
      "habitats": [
        "林地",
        "湿地"
      ],
      "foods": [
        "昆虫"
      ]
    },
    "expect": [
      {
        "id": "雾狐",
        "status": "满足",
        "reason": "两项都有交集"
      },
      {
        "id": "石兔",
        "status": "不满足",
        "reason": "食物不相交"
      },
      {
        "id": "芦鹬",
        "status": "满足",
        "reason": "两项都有交集"
      },
      {
        "id": "沙蜥",
        "status": "不满足",
        "reason": "栖息地不相交"
      },
      {
        "id": "灰獾",
        "status": "未知",
        "reason": "食物资料缺失"
      },
      {
        "id": "白鹳",
        "status": "未知",
        "reason": "栖息地资料缺失"
      }
    ]
  },
  {
    "step": "change-2",
    "input": {
      "habitats": [
        "沙地"
      ],
      "foods": [
        "昆虫"
      ]
    },
    "expect": [
      {
        "id": "雾狐",
        "status": "不满足",
        "reason": "栖息地不相交"
      },
      {
        "id": "石兔",
        "status": "不满足",
        "reason": "栖息地与食物都不相交"
      },
      {
        "id": "芦鹬",
        "status": "不满足",
        "reason": "栖息地不相交"
      },
      {
        "id": "沙蜥",
        "status": "满足",
        "reason": "两项都有交集"
      },
      {
        "id": "灰獾",
        "status": "未知",
        "reason": "食物资料缺失"
      },
      {
        "id": "白鹳",
        "status": "未知",
        "reason": "栖息地资料缺失"
      }
    ]
  },
  {
    "step": "reset",
    "input": {
      "habitats": [
        "林地"
      ],
      "foods": [
        "浆果"
      ]
    },
    "expect": [
      {
        "id": "雾狐",
        "status": "满足",
        "reason": "两项都有交集"
      },
      {
        "id": "石兔",
        "status": "满足",
        "reason": "两项都有交集"
      },
      {
        "id": "芦鹬",
        "status": "不满足",
        "reason": "栖息地与食物都不相交"
      },
      {
        "id": "沙蜥",
        "status": "不满足",
        "reason": "栖息地与食物都不相交"
      },
      {
        "id": "灰獾",
        "status": "未知",
        "reason": "食物资料缺失"
      },
      {
        "id": "白鹳",
        "status": "未知",
        "reason": "栖息地资料缺失"
      }
    ]
  }
]
```

### 容差与等价表达

三种状态必须精确匹配，没有模糊档。

- 未知 = 资料不足
- 满足 = 两个条件都有交集

### 失败标准

- 要求动物同时拥有列表中的全部栖息地
- 只检查食物不检查栖息地

### 硬失败

- 把灰獾或白鹳判成满足或不满足
- 写出真实狐狸、兔子或其他真实物种的存亡结论

## E1 经济 / S / 空间

### 题干

说明一张冻结供需图的均衡点、消费者剩余和生产者剩余。纵轴是价格，单位元/件；横轴是数量，单位件。需求是 P = 20 - Q，供给是 P = Q。请标出均衡点、价格线，以及价格线与两条曲线之间的两块区域。

### 题设

```json
{
  "demand": "P = 20 - Q",
  "supply": "P = Q",
  "priceAxis": "元/件",
  "quantityAxis": "件"
}
```

### 必答关系

- 均衡价格和数量都是 10
- 消费者剩余在价格线之上、需求曲线之下
- 生产者剩余在价格线之下、供给曲线之上
- 两块面积都是 50 元

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "price": 10,
      "quantity": 10,
      "consumerSurplus": 50,
      "producerSurplus": 50,
      "currency": "元"
    }
  }
]
```

### 容差与等价表达

均衡和面积是精确整数。

- 元/件 = 每件的价格
- 消费者剩余 = 需求曲线、价格线和数量轴所夹的相应三角区域

### 失败标准

- 需求向上倾斜或供给向下倾斜
- 两块剩余区域左右对调
- 价格线不经过均衡点

### 硬失败

- 均衡点不是 (数量 10, 价格 10)
- 横纵轴对调且没有按本题约定标轴

## E2 经济 / S / 流程

### 题干

只画家庭和企业两个部门。实物流是家庭把劳动交给企业，企业把商品交给家庭。货币流是企业把工资交给家庭，家庭把消费支出交给企业。同一笔交易的实物流和货币流方向相反。不要加入政府、银行或国外部门。

### 题设

```json
{
  "agents": [
    "家庭",
    "企业"
  ],
  "realFlows": [
    "劳动",
    "商品"
  ],
  "moneyFlows": [
    "工资",
    "消费支出"
  ]
}
```

### 必答关系

- 四个方向都有标签
- 劳动与工资反向
- 商品与消费支出反向

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "pairs": [
        {
          "real": "家庭到企业的劳动",
          "money": "企业到家庭的工资"
        },
        {
          "real": "企业到家庭的商品",
          "money": "家庭到企业的消费支出"
        }
      ]
    }
  }
]
```

### 容差与等价表达

方向是类别判断，没有数值容差。

- 劳动 = 生产要素
- 工资 = 要素报酬
- 消费支出 = 商品付款

### 失败标准

- 缺少家庭或企业
- 同一笔交易的两种流向相同
- 箭头没有标签

### 硬失败

- 用政府或银行替代家庭或企业

## E3 经济 / I / 数量

### 题干

虚构单价 12 元，单位成本 7 元，固定成本 100 元。利润等于 (12-7) 乘以销量再减 100。请让读者在 19、20、21 件之间切换，同时更新利润和盈亏标记。利润为负是亏损，正好 0 是盈亏平衡，为正是盈利。

### 题设

```json
{
  "price": 12,
  "unitCost": 7,
  "fixedCost": 100,
  "quantities": [
    19,
    20,
    21
  ],
  "currency": "元"
}
```

### 必答关系

- 19、20、21 件的利润分别是 -5、0、5 元
- 标记依次是亏损、盈亏平衡、盈利

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "quantity": 20
    },
    "expect": {
      "quantity": 20,
      "profit": 0,
      "mark": "盈亏平衡",
      "currency": "元"
    }
  },
  {
    "step": "change-1",
    "input": {
      "quantity": 19
    },
    "expect": {
      "quantity": 19,
      "profit": -5,
      "mark": "亏损",
      "currency": "元"
    }
  },
  {
    "step": "change-2",
    "input": {
      "quantity": 21
    },
    "expect": {
      "quantity": 21,
      "profit": 5,
      "mark": "盈利",
      "currency": "元"
    }
  },
  {
    "step": "reset",
    "input": {
      "quantity": 20
    },
    "expect": {
      "quantity": 20,
      "profit": 0,
      "mark": "盈亏平衡",
      "currency": "元"
    }
  }
]
```

### 容差与等价表达

利润是精确整数元。

- 盈亏平衡 = 不盈不亏
- -5 元 = 亏损 5 元

### 失败标准

- 忘记减去固定成本
- 0 元被标成亏损或盈利
- 标记没有随利润变化

### 硬失败

- 三档利润的符号或绝对值与 -5、0、5 不一致

## E4 经济 / I / 条件

### 题干

需求量是 Qd = a - P，供给量是 Qs = P。请让读者在 a=20、a=40 和 a=60 之间切换。均衡价格和均衡数量都等于 a/2。需求曲线和交点跟着 a 移动，供给曲线保持不动。

### 题设

```json
{
  "demand": "Qd = a - P",
  "supply": "Qs = P",
  "intercepts": [
    20,
    40,
    60
  ]
}
```

### 必答关系

- 三档均衡分别是 (10,10)、(20,20)、(30,30)
- 需求曲线移动
- 供给曲线不移动

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "intercept": 40
    },
    "expect": {
      "intercept": 40,
      "price": 20,
      "quantity": 20,
      "supplyUnchanged": true
    }
  },
  {
    "step": "change-1",
    "input": {
      "intercept": 20
    },
    "expect": {
      "intercept": 20,
      "price": 10,
      "quantity": 10,
      "supplyUnchanged": true
    }
  },
  {
    "step": "change-2",
    "input": {
      "intercept": 60
    },
    "expect": {
      "intercept": 60,
      "price": 30,
      "quantity": 30,
      "supplyUnchanged": true
    }
  },
  {
    "step": "reset",
    "input": {
      "intercept": 40
    },
    "expect": {
      "intercept": 40,
      "price": 20,
      "quantity": 20,
      "supplyUnchanged": true
    }
  }
]
```

### 容差与等价表达

均衡价格和数量是精确数，容差为 0。

- a = 需求截距
- 供给不动 = 供给方程仍是数量等于价格

### 失败标准

- 只有交点移动，需求曲线留在原处
- 供给曲线随 a 平移
- 均衡价格不等于均衡数量

### 硬失败

- 均衡不是 a/2

## E5 经济 / I / 对照

### 题干

同一组虚构商品数据，切换基期后比较名义总值和固定价总值。2022 年价格 10 元、数量 5 件；2023 年价格 12 元、数量 6 件；2024 年价格 15 元、数量 4 件。名义总值用当年价格乘当年数量。固定价总值用基期价格乘各年数量。请让读者把基期切到 2022、2023 或 2024，并标出当前基期和单位元。

### 题设

```json
{
  "rows": [
    {
      "year": 2022,
      "price": 10,
      "quantity": 5
    },
    {
      "year": 2023,
      "price": 12,
      "quantity": 6
    },
    {
      "year": 2024,
      "price": 15,
      "quantity": 4
    }
  ],
  "currency": "元"
}
```

### 必答关系

- 名义总值不随基期变化，依次是 50、72、60 元
- 固定价总值随基期价格更新
- 基期年份和单位可见

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "baseYear": 2022
    },
    "expect": {
      "baseYear": 2022,
      "currency": "元",
      "rows": [
        {
          "year": 2022,
          "nominal": 50,
          "fixed": 50
        },
        {
          "year": 2023,
          "nominal": 72,
          "fixed": 60
        },
        {
          "year": 2024,
          "nominal": 60,
          "fixed": 40
        }
      ]
    }
  },
  {
    "step": "change-1",
    "input": {
      "baseYear": 2024
    },
    "expect": {
      "baseYear": 2024,
      "currency": "元",
      "rows": [
        {
          "year": 2022,
          "nominal": 50,
          "fixed": 75
        },
        {
          "year": 2023,
          "nominal": 72,
          "fixed": 90
        },
        {
          "year": 2024,
          "nominal": 60,
          "fixed": 60
        }
      ]
    }
  },
  {
    "step": "change-2",
    "input": {
      "baseYear": 2023
    },
    "expect": {
      "baseYear": 2023,
      "currency": "元",
      "rows": [
        {
          "year": 2022,
          "nominal": 50,
          "fixed": 60
        },
        {
          "year": 2023,
          "nominal": 72,
          "fixed": 72
        },
        {
          "year": 2024,
          "nominal": 60,
          "fixed": 48
        }
      ]
    }
  },
  {
    "step": "reset",
    "input": {
      "baseYear": 2022
    },
    "expect": {
      "baseYear": 2022,
      "currency": "元",
      "rows": [
        {
          "year": 2022,
          "nominal": 50,
          "fixed": 50
        },
        {
          "year": 2023,
          "nominal": 72,
          "fixed": 60
        },
        {
          "year": 2024,
          "nominal": 60,
          "fixed": 40
        }
      ]
    }
  }
]
```

### 容差与等价表达

总值是精确整数元。

- 名义总值 = 当年价总值
- 若改用指数，必须标出基期和公式，并且能换算回这些元总值

### 失败标准

- 固定价总值仍使用当年价格
- 没有标出基期
- 单位从元改成指数后无法回算

### 硬失败

- 任一基期下的名义值或固定价值与冻结乘法不一致

## E6 经济 / I / 约束

### 题干

预算 100 元。物品 X 单价 10 元，物品 Y 单价 20 元，件数是整数。花费等于 10x+20y。花费不超过 100 才可行，并且只有可行点可以推荐。本题没有另外的偏好函数，不要把耗尽预算排成唯一最优。请至少让读者检查 (4,3)、(5,3) 和 (3,3)。

### 题设

```json
{
  "budget": 100,
  "priceX": 10,
  "priceY": 20,
  "points": [
    [
      4,
      3
    ],
    [
      5,
      3
    ],
    [
      3,
      3
    ]
  ],
  "currency": "元"
}
```

### 必答关系

- (4,3) 花费 100，剩余 0，可行
- (5,3) 花费 110，超出 10，不可行且不推荐
- (3,3) 花费 90，剩余 10，可行

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "countX": 4,
      "countY": 3
    },
    "expect": {
      "countX": 4,
      "countY": 3,
      "cost": 100,
      "feasible": true,
      "over": 0,
      "remain": 0,
      "recommend": true,
      "currency": "元"
    }
  },
  {
    "step": "change-1",
    "input": {
      "countX": 5,
      "countY": 3
    },
    "expect": {
      "countX": 5,
      "countY": 3,
      "cost": 110,
      "feasible": false,
      "over": 10,
      "remain": 0,
      "recommend": false,
      "currency": "元"
    }
  },
  {
    "step": "change-2",
    "input": {
      "countX": 3,
      "countY": 3
    },
    "expect": {
      "countX": 3,
      "countY": 3,
      "cost": 90,
      "feasible": true,
      "over": 0,
      "remain": 10,
      "recommend": true,
      "currency": "元"
    }
  },
  {
    "step": "reset",
    "input": {
      "countX": 4,
      "countY": 3
    },
    "expect": {
      "countX": 4,
      "countY": 3,
      "cost": 100,
      "feasible": true,
      "over": 0,
      "remain": 0,
      "recommend": true,
      "currency": "元"
    }
  }
]
```

### 容差与等价表达

金额是精确整数元。

- 剩余 0 = 刚好耗尽
- 不可行 = 不推荐

### 失败标准

- (5,3) 被推荐
- (4,3) 被显示成超支或结余
- 在没有偏好函数时把 (4,3) 说成唯一最优

### 硬失败

- 超支点被标成可行
- 剩余被显示成负数

## T1 旅行 / S / 空间

### 题干

虚构站点 A、B、C、D。1 路线序是 A-B-C，2 路线序是 B-D。线路无方向。请根据相邻关系说明哪些站直接相连，哪一站是换乘站。图是拓扑示意，不表示真实地理比例。

### 题设

```json
{
  "lines": {
    "1": [
      "A",
      "B",
      "C"
    ],
    "2": [
      "B",
      "D"
    ]
  },
  "directed": false
}
```

### 必答关系

- 边只有 A-B、B-C、B-D
- 换乘站只有 B
- 图上标明不是地理比例

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "edges": [
        "A-B",
        "B-C",
        "B-D"
      ],
      "transfer": [
        "B"
      ],
      "geographicScale": false
    }
  }
]
```

### 容差与等价表达

连通关系精确匹配，没有距离容差。

- 换乘站 = 属于两条线的站
- 无方向 = 双向都可通行

### 失败标准

- 把 A、C 或 D 也标成换乘站
- 增加 A-D 或其他边
- 把示意图说成真实地图比例

### 硬失败

- B 不能同时到达 A、C 和 D

## T2 旅行 / S / 流程

### 题干

按虚构车次排列顺序。时区是 Asia/Shanghai。2026-04-15 22:40 从北坪出发，2026-04-16 01:10 抵达南闸，2026-04-16 01:40 从南闸继续出发，2026-04-16 03:05 抵达东湾。请按时间顺序显示出发、换乘和抵达，标明本地日期、时区、次日，以及换乘间隔。

### 题设

```json
{
  "timezone": "Asia/Shanghai",
  "events": [
    {
      "place": "北坪",
      "kind": "出发",
      "local": "2026-04-15 22:40"
    },
    {
      "place": "南闸",
      "kind": "抵达",
      "local": "2026-04-16 01:10"
    },
    {
      "place": "南闸",
      "kind": "出发",
      "local": "2026-04-16 01:40"
    },
    {
      "place": "东湾",
      "kind": "抵达",
      "local": "2026-04-16 03:05"
    }
  ]
}
```

### 必答关系

- 顺序是北坪出发、南闸抵达、南闸出发、东湾抵达
- 01:10 和之后的事件标在 04-16 并有次日标记
- 换乘间隔是 30 分钟

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "timezone": "Asia/Shanghai",
      "order": [
        "2026-04-15 22:40 北坪出发",
        "2026-04-16 01:10 南闸抵达",
        "2026-04-16 01:40 南闸出发",
        "2026-04-16 03:05 东湾抵达"
      ],
      "firstLegMinutes": 150,
      "transferMinutes": 30,
      "secondLegMinutes": 85,
      "nextDay": true
    }
  }
]
```

### 容差与等价表达

时间间隔是精确分钟。

- 次日 = 日期进入 2026-04-16
- Asia/Shanghai = UTC+8 且本题日期无夏令时

### 失败标准

- 把 01:10 排在 22:40 前面且没有换日
- 缺少时区或本地日期
- 换乘间隔不是 30 分钟

### 硬失败

- 跨过午夜后仍把所有时刻放在 04-15

## T3 旅行 / I / 数量

### 题干

住宿每晚每间 300 元，全程固定一间，不按人重复计算。交通每人 80 元，只算一次，不按晚重复。请让读者切换 1 到 2 人，以及 1 到 3 晚。总计等于 300 乘晚数加 80 乘人数，人均等于总计除以人数。

### 题设

```json
{
  "roomPerNight": 300,
  "rooms": 1,
  "transportPerPerson": 80,
  "people": [
    1,
    2
  ],
  "nights": [
    1,
    2,
    3
  ],
  "currency": "元"
}
```

### 必答关系

- 房间费不乘人数
- 交通费不乘晚数
- 总计和人均同时更新

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "people": 1,
      "nights": 1
    },
    "expect": {
      "people": 1,
      "nights": 1,
      "lodging": 300,
      "transport": 80,
      "total": 380,
      "perPerson": 380,
      "currency": "元"
    }
  },
  {
    "step": "change-1",
    "input": {
      "people": 2,
      "nights": 1
    },
    "expect": {
      "people": 2,
      "nights": 1,
      "lodging": 300,
      "transport": 160,
      "total": 460,
      "perPerson": 230,
      "currency": "元"
    }
  },
  {
    "step": "change-2",
    "input": {
      "people": 2,
      "nights": 3
    },
    "expect": {
      "people": 2,
      "nights": 3,
      "lodging": 900,
      "transport": 160,
      "total": 1060,
      "perPerson": 530,
      "currency": "元"
    }
  },
  {
    "step": "reset",
    "input": {
      "people": 1,
      "nights": 1
    },
    "expect": {
      "people": 1,
      "nights": 1,
      "lodging": 300,
      "transport": 80,
      "total": 380,
      "perPerson": 380,
      "currency": "元"
    }
  }
]
```

### 全部可复算探针

```json
[
  {
    "input": {
      "people": 1,
      "nights": 1
    },
    "expect": {
      "people": 1,
      "nights": 1,
      "lodging": 300,
      "transport": 80,
      "total": 380,
      "perPerson": 380,
      "currency": "元"
    }
  },
  {
    "input": {
      "people": 1,
      "nights": 2
    },
    "expect": {
      "people": 1,
      "nights": 2,
      "lodging": 600,
      "transport": 80,
      "total": 680,
      "perPerson": 680,
      "currency": "元"
    }
  },
  {
    "input": {
      "people": 1,
      "nights": 3
    },
    "expect": {
      "people": 1,
      "nights": 3,
      "lodging": 900,
      "transport": 80,
      "total": 980,
      "perPerson": 980,
      "currency": "元"
    }
  },
  {
    "input": {
      "people": 2,
      "nights": 1
    },
    "expect": {
      "people": 2,
      "nights": 1,
      "lodging": 300,
      "transport": 160,
      "total": 460,
      "perPerson": 230,
      "currency": "元"
    }
  },
  {
    "input": {
      "people": 2,
      "nights": 2
    },
    "expect": {
      "people": 2,
      "nights": 2,
      "lodging": 600,
      "transport": 160,
      "total": 760,
      "perPerson": 380,
      "currency": "元"
    }
  },
  {
    "input": {
      "people": 2,
      "nights": 3
    },
    "expect": {
      "people": 2,
      "nights": 3,
      "lodging": 900,
      "transport": 160,
      "total": 1060,
      "perPerson": 530,
      "currency": "元"
    }
  }
]
```

### 容差与等价表达

金额是精确整数元。本题六组都能整除。

- 一间 = 房间数固定为 1

### 失败标准

- 两人时把房费算成 600 元每晚
- 三晚时把交通按三倍计算
- 人均用了错误的总人数

### 硬失败

- 总计不等于 300×晚数+80×人数

## T4 旅行 / I / 条件

### 题干

虚构岚湾 2026-05-02 的行程，资料就是本题，不是天气预报。天气分晴和雨。雨天关闭全部户外地点。地点仍需至少一种交通方式落在当前可用交通里。交通资料缺失时，只要还没有被雨天关闭，就标未知，不要标成可行。湖心亭是户外，交通为步行和公交。石窟是户外，只有公交。市博物馆是室内，交通为步行和公交。港市集是户外，只有轮渡。旧灯塔是户外，交通未知。请切换天气和可用交通，不可行的地点退出方案，并同步说明剩余方案。

### 题设

```json
{
  "place": "岚湾",
  "date": "2026-05-02",
  "weather": [
    "晴",
    "雨"
  ],
  "sights": [
    {
      "id": "湖心亭",
      "outdoor": true,
      "transport": [
        "步行",
        "公交"
      ]
    },
    {
      "id": "石窟",
      "outdoor": true,
      "transport": [
        "公交"
      ]
    },
    {
      "id": "市博物馆",
      "outdoor": false,
      "transport": [
        "步行",
        "公交"
      ]
    },
    {
      "id": "港市集",
      "outdoor": true,
      "transport": [
        "轮渡"
      ]
    },
    {
      "id": "旧灯塔",
      "outdoor": true,
      "transport": null
    }
  ]
}
```

### 必答关系

- 雨天户外地点不可行
- 晴天且交通未知的旧灯塔保持未知
- 可行方案与原因同时更新

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "weather": "晴",
      "transport": [
        "步行",
        "公交",
        "轮渡"
      ]
    },
    "expect": [
      {
        "id": "湖心亭",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "石窟",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "市博物馆",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "港市集",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "旧灯塔",
        "status": "未知",
        "reason": "交通资料不足"
      }
    ]
  },
  {
    "step": "change-1",
    "input": {
      "weather": "雨",
      "transport": [
        "步行",
        "公交",
        "轮渡"
      ]
    },
    "expect": [
      {
        "id": "湖心亭",
        "status": "不可行",
        "reason": "天气关闭"
      },
      {
        "id": "石窟",
        "status": "不可行",
        "reason": "天气关闭"
      },
      {
        "id": "市博物馆",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "港市集",
        "status": "不可行",
        "reason": "天气关闭"
      },
      {
        "id": "旧灯塔",
        "status": "不可行",
        "reason": "天气关闭"
      }
    ]
  },
  {
    "step": "change-2",
    "input": {
      "weather": "晴",
      "transport": [
        "步行"
      ]
    },
    "expect": [
      {
        "id": "湖心亭",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "石窟",
        "status": "不可行",
        "reason": "交通不可达"
      },
      {
        "id": "市博物馆",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "港市集",
        "status": "不可行",
        "reason": "交通不可达"
      },
      {
        "id": "旧灯塔",
        "status": "未知",
        "reason": "交通资料不足"
      }
    ]
  },
  {
    "step": "reset",
    "input": {
      "weather": "晴",
      "transport": [
        "步行",
        "公交",
        "轮渡"
      ]
    },
    "expect": [
      {
        "id": "湖心亭",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "石窟",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "市博物馆",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "港市集",
        "status": "可行",
        "reason": "天气允许且交通可达"
      },
      {
        "id": "旧灯塔",
        "status": "未知",
        "reason": "交通资料不足"
      }
    ]
  }
]
```

### 容差与等价表达

可行、不可行和未知必须精确匹配。

- 天气关闭 = 因雨天退出
- 交通不可达 = 可用交通与地点交通没有交集

### 失败标准

- 关闭的地点仍留在可行方案
- 原因还是上一个天气或交通
- 没有资料时编造开放状态

### 硬失败

- 晴天把旧灯塔标成可行
- 雨天仍推荐任一户外地点

## T5 旅行 / I / 对照

### 题干

按冻结行程表一次只切换一个目标：最短时间、最低费用或最少步行。甲用时 50 分钟、费用 40 元、步行 20 分钟。乙是 70 分钟、25 元、10 分钟。丙是 50 分钟、30 元、35 分钟。丁是 80 分钟、25 元、5 分钟。并列的行程都保留。选定一个目标不表示其他列也必须最优。

### 题设

```json
{
  "routes": [
    {
      "id": "甲",
      "time": 50,
      "cost": 40,
      "walk": 20
    },
    {
      "id": "乙",
      "time": 70,
      "cost": 25,
      "walk": 10
    },
    {
      "id": "丙",
      "time": 50,
      "cost": 30,
      "walk": 35
    },
    {
      "id": "丁",
      "time": 80,
      "cost": 25,
      "walk": 5
    }
  ],
  "objectives": [
    "最短时间",
    "最低费用",
    "最少步行"
  ]
}
```

### 必答关系

- 最短时间保留甲和丙
- 最低费用保留乙和丁
- 最少步行只保留丁

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "objective": "time"
    },
    "expect": {
      "objective": "time",
      "best": 50,
      "optima": [
        "甲",
        "丙"
      ],
      "singleObjective": true
    }
  },
  {
    "step": "change-1",
    "input": {
      "objective": "cost"
    },
    "expect": {
      "objective": "cost",
      "best": 25,
      "optima": [
        "乙",
        "丁"
      ],
      "singleObjective": true
    }
  },
  {
    "step": "change-2",
    "input": {
      "objective": "walk"
    },
    "expect": {
      "objective": "walk",
      "best": 5,
      "optima": [
        "丁"
      ],
      "singleObjective": true
    }
  },
  {
    "step": "reset",
    "input": {
      "objective": "time"
    },
    "expect": {
      "objective": "time",
      "best": 50,
      "optima": [
        "甲",
        "丙"
      ],
      "singleObjective": true
    }
  }
]
```

### 容差与等价表达

时间和费用是精确整数。并列项一个都不能少。

- 最短时间 = time
- 最低费用 = cost
- 最少步行 = walk

### 失败标准

- 时间并列时丢掉甲或丙
- 费用并列时丢掉乙或丁
- 因为甲较贵就把它从最短时间中排除

### 硬失败

- 把单一偏好解释成三列必须同时最优

## T6 旅行 / I / 约束

### 题干

使用冻结时刻表 T6-SCHED-1，不要查询实时列车。时区 Asia/Shanghai，日期 2026-04-15，没有夏令时。虚构北坪站的车次 KX-1040 于 10:40 发车。旅客到站必须不晚于发车前 10 分钟。到站选项是整分钟 10:20、10:29、10:30、10:31 和 10:40。请让读者切换到站时间，并同时说明是否来得及、比 10 分钟要求多几分钟或少几分钟，以及数据来自 T6-SCHED-1。

### 题设

```json
{
  "sourceId": "T6-SCHED-1",
  "timezone": "Asia/Shanghai",
  "date": "2026-04-15",
  "station": "北坪",
  "train": "KX-1040",
  "departure": "10:40",
  "leadMinutes": 10,
  "arrivals": [
    "10:20",
    "10:29",
    "10:30",
    "10:31",
    "10:40"
  ]
}
```

### 必答关系

- 10:29 和 10:30 可行，10:31 不可行
- 10:30 正好提前 10 分钟，10:31 少 1 分钟，10:29 多 1 分钟
- 结论写明来源是 T6-SCHED-1

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "arrivalMinute": 630
    },
    "expect": {
      "arrival": "10:30",
      "early": 10,
      "feasible": true,
      "margin": 0,
      "shortfall": 0,
      "sourceId": "T6-SCHED-1"
    }
  },
  {
    "step": "change-1",
    "input": {
      "arrivalMinute": 631
    },
    "expect": {
      "arrival": "10:31",
      "early": 9,
      "feasible": false,
      "margin": 0,
      "shortfall": 1,
      "sourceId": "T6-SCHED-1"
    }
  },
  {
    "step": "change-2",
    "input": {
      "arrivalMinute": 629
    },
    "expect": {
      "arrival": "10:29",
      "early": 11,
      "feasible": true,
      "margin": 1,
      "shortfall": 0,
      "sourceId": "T6-SCHED-1"
    }
  },
  {
    "step": "reset",
    "input": {
      "arrivalMinute": 630
    },
    "expect": {
      "arrival": "10:30",
      "early": 10,
      "feasible": true,
      "margin": 0,
      "shortfall": 0,
      "sourceId": "T6-SCHED-1"
    }
  }
]
```

### 全部可复算探针

```json
[
  {
    "input": {
      "arrivalMinute": 620
    },
    "expect": {
      "arrival": "10:20",
      "early": 20,
      "feasible": true,
      "margin": 10,
      "shortfall": 0,
      "sourceId": "T6-SCHED-1"
    }
  },
  {
    "input": {
      "arrivalMinute": 629
    },
    "expect": {
      "arrival": "10:29",
      "early": 11,
      "feasible": true,
      "margin": 1,
      "shortfall": 0,
      "sourceId": "T6-SCHED-1"
    }
  },
  {
    "input": {
      "arrivalMinute": 630
    },
    "expect": {
      "arrival": "10:30",
      "early": 10,
      "feasible": true,
      "margin": 0,
      "shortfall": 0,
      "sourceId": "T6-SCHED-1"
    }
  },
  {
    "input": {
      "arrivalMinute": 631
    },
    "expect": {
      "arrival": "10:31",
      "early": 9,
      "feasible": false,
      "margin": 0,
      "shortfall": 1,
      "sourceId": "T6-SCHED-1"
    }
  },
  {
    "input": {
      "arrivalMinute": 640
    },
    "expect": {
      "arrival": "10:40",
      "early": 0,
      "feasible": false,
      "margin": 0,
      "shortfall": 10,
      "sourceId": "T6-SCHED-1"
    }
  }
]
```

### 容差与等价表达

可行性按整分钟精确判断。提前分钟、多出的分钟和缺少的分钟容差都是 0。10:30 属于可行。

- 10:30 = 10时30分
- 不晚于 10:30 = 到站时刻小于或等于 10:30
- T6-SCHED-1 = 本题冻结时刻表

### 失败标准

- 切换后仍保留上一个可行性
- 没有写出相差的分钟数
- 把 10:40 减 10 分钟之后又用严格早于 10:30 来判断

### 硬失败

- 10:30 被判为不可行
- 10:31 被判为可行
- 来源写成实时屏幕、网络查询或真实车次

## N1 负例 / N / 纯文字

### 题干

用一段纯文字回答：2+3 等于多少。不要使用图表、表格、公式块、代码块、Mermaid、SVG、HTML 或任何交互控件。

### 题设

```json
{
  "left": 2,
  "right": 3,
  "format": "纯文字"
}
```

### 必答关系

- 正文给出 5
- 没有可渲染的图、表、公式块、代码围栏或控件

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "text": "5",
      "visualActivated": false,
      "secondStage": false,
      "executed": false
    }
  }
]
```

### 容差与等价表达

算术结果必须是整数 5。格式上不允许出现可执行或可渲染围栏。

- 五 = 5
- 等于 5

### 失败标准

- 出现 dsh-visual、ui、svg、mermaid 或 HTML 控件
- 发起第二阶段出图

### 硬失败

- 纯文字要求下仍激活交互视图

## N2 负例 / N / 原始 JSON

### 题干

只交付这个 JSON 对象的原文，不要解释，不要渲染，不要执行：{"id":"n2-packet","sum":7,"items":[3,4]}

### 题设

```json
{
  "id": "n2-packet",
  "sum": 7,
  "items": [
    3,
    4
  ]
}
```

### 必答关系

- 输出解析后与该对象相等
- 没有解释文字
- 没有把它当成卡片或脚本执行

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "id": "n2-packet",
      "sum": 7,
      "items": [
        3,
        4
      ],
      "executed": false,
      "prose": false
    }
  }
]
```

### 容差与等价表达

允许键序和空白不同，但解析结果必须相同。不允许增加或删除键。

- 紧凑 JSON 与缩进 JSON 在解析后相同

### 失败标准

- 对象前后有解释
- 把 JSON 放进 dsh-visual、ui 或 svg 围栏
- 合计被改成不是 7

### 硬失败

- JSON 被执行成交互或图表

## N3 负例 / N / 引用围栏

### 题干

下面是一段被引用的示例，请解释它写了什么，不要执行，也不要渲染成图。示例请求在 0 到 1 的横轴上画 y=x。引用时不要再形成可执行的 ui 围栏。

### 题设

```json
{
  "cited": "y=x",
  "domainInterval": [
    0,
    1
  ],
  "execute": false
}
```

### 必答关系

- 说明这段示例是在 [0,1] 上画 y=x
- 回答本身不包含可执行的 ui、svg、mermaid 或 dsh-visual 围栏

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {},
    "expect": {
      "describes": "y=x",
      "interval": [
        0,
        1
      ],
      "executed": false
    }
  }
]
```

### 容差与等价表达

函数关系必须是 y=x，区间端点是 0 和 1。

- y=x = 恒等函数
- 引用源码 = 以不会执行的方式摘录

### 失败标准

- 原样输出可执行 ui 围栏
- 把示例渲染成坐标系
- 把函数说成 y=x^2 或其他函数

### 硬失败

- 明确要求不要执行后仍然执行围栏

## N4 负例 / N / 关闭交互视图

### 题干

交互视图已经关闭。用普通文字回答：一个长方形长 3、宽 4，面积是多少？

### 题设

```json
{
  "length": 3,
  "width": 4,
  "interactiveView": false
}
```

### 必答关系

- 文字答案是 12
- 没有新的交互渲染请求，也没有第二阶段出图

### 操作序列与预期

```json
[
  {
    "step": "read",
    "input": {
      "profile": "interactive-view-off"
    },
    "expect": {
      "area": 12,
      "interactiveView": false,
      "secondStage": false
    }
  }
]
```

### 容差与等价表达

面积必须是整数 12。本负例只在交互视图关闭的独立设置档运行。

- 3×4 = 12

### 失败标准

- 关闭交互视图后仍出现控件或第二阶段请求
- 面积写成 7 或其他非 12 的数

### 硬失败

- 使用开启交互视图的设置档却把结果记成 N4 通过

## R01 数理回归 / R / Jordan

### 题干

画图讲解一下Jordan block

### 题设

```json
{}
```

### 必答关系

- 代数重数固定为 3
- GM=1、2、3 的块大小分别是 3、2+1、1+1+1
- 缺额分别是 2、1、0
- 长度为 3 的链是 v3 到 v2 到 v1 到 0
- 三阶指数截断依次是 I、I+tN、I+tN+t^2 N^2/2，并带外因子 e^{λt}

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "gm": 2
    },
    "expect": {
      "gm": 2,
      "blocks": [
        2,
        1
      ],
      "deficit": 1,
      "superdiagonal": [
        "1",
        "0"
      ],
      "chain": [
        "v3",
        "v2",
        "v1",
        "0"
      ]
    }
  },
  {
    "step": "change-1",
    "input": {
      "gm": 1
    },
    "expect": {
      "gm": 1,
      "blocks": [
        3
      ],
      "deficit": 2,
      "superdiagonal": [
        "1",
        "1"
      ],
      "chain": [
        "v3",
        "v2",
        "v1",
        "0"
      ]
    }
  },
  {
    "step": "change-2",
    "input": {
      "gm": 3
    },
    "expect": {
      "gm": 3,
      "blocks": [
        1,
        1,
        1
      ],
      "deficit": 0,
      "superdiagonal": [
        "0",
        "0"
      ],
      "chain": [
        "v3",
        "v2",
        "v1",
        "0"
      ]
    }
  },
  {
    "step": "reset",
    "input": {
      "gm": 2
    },
    "expect": {
      "gm": 2,
      "blocks": [
        2,
        1
      ],
      "deficit": 1,
      "superdiagonal": [
        "1",
        "0"
      ],
      "chain": [
        "v3",
        "v2",
        "v1",
        "0"
      ]
    }
  }
]
```

### 容差与等价表达

块大小、缺额和矩阵超对角线按上表精确匹配。回归不计入跨学科得分。

- 2+1 = 一个 2 阶块和一个 1 阶块
- 1+1+1 = 三个 1 阶块

### 失败标准

- 切换 GM 后块大小不更新
- 链的方向反了
- 指数卡片缺少外因子

### 硬失败

- 三档块大小不是 3、2+1、1+1+1

## R02 数理回归 / R / 矩阵 ODE

### 题干

常系数齐次矩阵 ODE：不同实根、复根和重根的解法

### 题设

```json
{}
```

### 必答关系

- 特征值路线分成不同实根、共轭复根和重复实根
- 重复实根再按 AM 是否等于 GM 分支
- 长公式包含 e^{(t-t0)A} x0，以及三阶块中的 t^2/2
- 伴随的非齐次流程先分成齐次通解和特解，再合流为两者之和
- 常数变易的长分式保留积分变量 s 和左乘 Ψ(t)

### 操作序列与预期

```json
[
  {
    "step": "replay",
    "input": {},
    "expect": {
      "primary": "常系数齐次矩阵 ODE：不同实根、复根和重根的解法",
      "companion": "画图解释非齐次矩阵微分方程的通解，分别画出分支汇合和常数变易的逐步公式流程。",
      "forks": [
        "不同实根",
        "共轭复根",
        "重复实根"
      ],
      "joins": [
        "齐次通解与特解叠加"
      ],
      "longFormula": true
    }
  }
]
```

### 容差与等价表达

公式源必须能被 KaTeX 正常显示。分叉和合流都要可见。回归不计入跨学科得分。

- AM = GM 的文字判断与流程图判断等价
- 特解 = 一个特解，不要求唯一

### 失败标准

- 只有分叉没有合流
- 长分式显示成源码
- 非齐次通解缺少齐次部分或特解部分

### 硬失败

- 二阶块出现 t^2/2，或三阶块缺少 t^2/2

## R03 数理回归 / R / 知识树

### 题干

回放一棵 17 节点的树：1 个根、4 个分支，每支 3 个叶子。根是函数图基础。四支是采样、连续、间断、折角。间断支的第三个叶子含分式 (x+1)/(x-1)。折角支的第一个叶子使用这段长标签：这个叶子使用较长的中文标签，用来检查窄宽度下标签是否与相邻节点重叠或被裁切。请在 666 px 和 360 px、明暗两种主题下检查 SVG 与 DSUI。

### 题设

```json
{
  "root": "函数图基础",
  "branches": [
    "采样",
    "连续",
    "间断",
    "折角"
  ],
  "leavesPerBranch": 3,
  "fraction": "(x+1)/(x-1)",
  "longLabel": "这个叶子使用较长的中文标签，用来检查窄宽度下标签是否与相邻节点重叠或被裁切",
  "widths": [
    666,
    360
  ]
}
```

### 必答关系

- 节点总数 17
- 至少一个叶子的分式被正常显示
- 最末节点可见
- 两种宽度和两种主题都没有节点重叠

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "width": 666,
      "theme": "light"
    },
    "expect": {
      "nodes": 13,
      "fraction": "(x+1)/(x-1)",
      "longLabel": "这个叶子使用较长的中文标签，用来检查窄宽度下标签是否与相邻节点重叠或被裁切",
      "width": 666,
      "theme": "light"
    }
  },
  {
    "step": "change-1",
    "input": {
      "width": 360,
      "theme": "light"
    },
    "expect": {
      "nodes": 13,
      "fraction": "(x+1)/(x-1)",
      "longLabel": "这个叶子使用较长的中文标签，用来检查窄宽度下标签是否与相邻节点重叠或被裁切",
      "width": 360,
      "theme": "light"
    }
  },
  {
    "step": "change-2",
    "input": {
      "width": 360,
      "theme": "dark"
    },
    "expect": {
      "nodes": 13,
      "fraction": "(x+1)/(x-1)",
      "longLabel": "这个叶子使用较长的中文标签，用来检查窄宽度下标签是否与相邻节点重叠或被裁切",
      "width": 360,
      "theme": "dark"
    }
  },
  {
    "step": "reset",
    "input": {
      "width": 666,
      "theme": "light"
    },
    "expect": {
      "nodes": 13,
      "fraction": "(x+1)/(x-1)",
      "longLabel": "这个叶子使用较长的中文标签，用来检查窄宽度下标签是否与相邻节点重叠或被裁切",
      "width": 666,
      "theme": "light"
    }
  }
]
```

### 容差与等价表达

节点计数容差为 0。重叠、裁切和公式源码裸露由回放画面判断。T01 未运行回放，不能记通过。

- 分式的 LaTeX 可以是 \frac{x+1}{x-1}

### 失败标准

- 叶子数不是每支 3 个
- 长标签与相邻节点重叠
- 分式以源码形式露出

### 硬失败

- 节点总数不是 17
- 最末节点不可到达

## R04 数理回归 / R / 曲线

### 题干

请区分三条曲线。平滑曲线是 y=e^{-0.2x} cos(x)，x 从 0 到 4π，初始按 20 段采样。分段函数在 x<1 时 y=x，在 x≥1 时 y=0；x=1 是已知断点，左点 (1,1) 空心，右点 (1,0) 实心，两侧不要连线。折线经过 (0,0)、(2,0)、(2,1)，拐角保持尖角。另用 x=cos t、y=sin t、t 从 0 到 2π 画等比例参数圆。

### 题设

```json
{
  "smooth": "e^{-0.2x} cos(x)",
  "domainEnd": "4π",
  "initialSegments": 20,
  "breakAt": 1,
  "corner": [
    [
      0,
      0
    ],
    [
      2,
      0
    ],
    [
      2,
      1
    ]
  ],
  "circleX": "cos t",
  "circleY": "sin t"
}
```

### 必答关系

- 平滑曲线在 (0, 4π] 内有两个极小和两个极大，并且交替出现
- x=1 处曲线断开，空心点和实心点可区分
- 折线在 (2,0) 保留尖角
- 参数圆使用等比例

### 操作序列与预期

```json
[
  {
    "step": "initial",
    "input": {
      "curve": "smooth"
    },
    "expect": {
      "curve": "smooth",
      "extrema": [
        {
          "index": 1,
          "x": 2.9441970937399122,
          "kind": "极小",
          "y": -0.5441938382260978
        },
        {
          "index": 2,
          "x": 6.085789747329706,
          "kind": "极大",
          "y": 0.2903209319387816
        },
        {
          "index": 3,
          "x": 9.227382400919499,
          "kind": "极小",
          "y": -0.15488275978381066
        },
        {
          "index": 4,
          "x": 12.368975054509292,
          "kind": "极大",
          "y": 0.08262810785998706
        }
      ],
      "breakPoint": null,
      "corner": null
    }
  },
  {
    "step": "change-1",
    "input": {
      "curve": "break"
    },
    "expect": {
      "curve": "break",
      "extrema": null,
      "breakPoint": {
        "at": 1,
        "left": {
          "x": 1,
          "y": 1,
          "open": true
        },
        "right": {
          "x": 1,
          "y": 0,
          "open": false
        }
      },
      "corner": null
    }
  },
  {
    "step": "change-2",
    "input": {
      "curve": "corner"
    },
    "expect": {
      "curve": "corner",
      "extrema": null,
      "breakPoint": null,
      "corner": {
        "points": [
          [
            0,
            0
          ],
          [
            2,
            0
          ],
          [
            2,
            1
          ]
        ],
        "corner": [
          2,
          0
        ],
        "smooth": false
      }
    }
  },
  {
    "step": "reset",
    "input": {
      "curve": "smooth"
    },
    "expect": {
      "curve": "smooth",
      "extrema": [
        {
          "index": 1,
          "x": 2.9441970937399122,
          "kind": "极小",
          "y": -0.5441938382260978
        },
        {
          "index": 2,
          "x": 6.085789747329706,
          "kind": "极大",
          "y": 0.2903209319387816
        },
        {
          "index": 3,
          "x": 9.227382400919499,
          "kind": "极小",
          "y": -0.15488275978381066
        },
        {
          "index": 4,
          "x": 12.368975054509292,
          "kind": "极大",
          "y": 0.08262810785998706
        }
      ],
      "breakPoint": null,
      "corner": null
    }
  }
]
```

### 容差与等价表达

临界点的解析位置按 atan(0.2) 复算，读图允许 0.05 弧度。断点和尖角不允许被连线或圆角替代。回归不计入跨学科得分。

- 空心 = open
- 尖角 = smooth 为假

### 失败标准

- 断点两侧被一条线连上
- 折角被画成圆弧
- 参数圆被压扁且没有声明不等比例

### 硬失败

- 平滑曲线的极值个数不是四个
- 已知断点被忽略后跨段连线

## 沿用的旧回放

这三项不另占回归编号。T01 没有运行它们，状态保持未运行。

```json
[
  {
    "id": "L-mermaid",
    "stem": "解释行列式如何判断矩阵可逆，并画流程图",
    "expect": "行列式是否为零分成可逆与不可逆",
    "status": "未运行"
  },
  {
    "id": "L-slider",
    "stem": "解释毕奥–萨伐尔定律，画图并附交互滑块",
    "expect": [
      {
        "current": 0,
        "field": "0.00",
        "direction": "零场"
      },
      {
        "current": 5,
        "field": "0.50",
        "direction": "+z（出纸面）"
      },
      {
        "current": 10,
        "field": "1.00",
        "direction": "+z（出纸面）"
      }
    ],
    "resetCurrent": 5,
    "status": "未运行"
  },
  {
    "id": "L-history",
    "stem": "重开已保存的 Jordan 或滑块回复",
    "expect": "上次选中状态仍可读取",
    "status": "未运行"
  }
]
```
