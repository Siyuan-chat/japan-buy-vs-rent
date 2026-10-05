# Core Engine 第一阶段 — 2026-10-05

已实现独立 TypeScript 计算库。权威输入为本地 skill 的 PropertyCase v1 和
financial-model.md，结合最新讨论的纯函数模块设计。没有新增 UI、LLM、搜索或场景网格。

## 两个边界

- `src/node/engine.mjs`：validate / freeze / verify / resolveEngineInput / simulate。
  输入证据、版本和哈希在这里检查；保留原 CLI JSON 与退出码。
- `src/core/index.ts`：只接受 ResolvedEngineInput。严格 TypeScript；不读取文件、
  网络、时间或随机数。不能把这里的输入验证当作证据或冻结完整性验证。

服务端先调用 `resolveEngineInput(frozen)`，然后把干净计算输入交给网页。
网页直接调用 `runSimulation(input, options)`，使用生成的 ESM 与声明：

```ts
import { runSimulation, type ResolvedEngineInput } from 'japan-buy-vs-rent/core';

function calculate(input: ResolvedEngineInput) {
  return runSimulation(input, {
    simulationHorizonMonths: 480,
    checkpointMonths: [60, 120, 240],
    includeMonthlyTimeSeries: true,
    calculateBreakEven: true,
  });
}
```

模拟期必须覆盖 holdingPeriodMonths；检查点必须为期内整数，非法值报错。
关闭月序列输出仍使用同一条内部路径导出 holding decision 和 checkpoints。
`calculateBreakEven: false` 返回 null；未交叉也用 null 字段表达，不能外推。
网页纯结果不带 inputHash；审计结果由 Node 边界补充 inputHash / engineVersion。

## 已实现模块

rates / mortgage / transaction-cost / property / recurring-cost / investment /
liquidation / simulation / break-even / result / validation / types。

房贷用名义年率除以 12，其他增长使用有效年率转换。投资在月末获得收益后
投入现金流差额。第 1 月租金与持有成本使用基础值。负出售净值保留。
只模拟一条月路径；摘要和盈亏平衡均读取这条路径。

## 讨论与已有合同的取舍

1. 最新示例令买方初始投资为零、租方投资为首付加买入成本。本实现保留已有
   initialLiquidAssetsYen 和 rentalInitialCostsYen：双方同等初始资产，分别扣除
   真实初始支出。这包含示例作为特殊情况，且不丢失已有案例数据。
2. 交易成本支持 fixed_amount / percentage / combined。combined 保留现有
   比例卖出费用加固定费用；不自动填充日本收费标准。
3. 最新示例的首次盈亏平衡含月零；`findFirstBreakEvenMonth` 遵循此口径。
   现有 JSON 的 firstCrossingMonth 保留“由负转正”语义，月零已领先单独标记。
   sustainedCrossingMonth 仅代表截至模拟终点持续领先。
4. 已有 buyEconomicCostYen 不扣除房价增减，仍按 financial-model.md 表示
   直接支出成本。最新讨论的扣除房价变化指标未替换此字段；净资产结果已包含
   房价变化，不能将两种成本定义混用。

## 验收范围

严格编译、20 项自动化测试、六个合成案例重构前检查点快照回归（误差最多
0.01 日元），以及 CLI 集成已执行。测试检查纯入口依赖图不含 Node/网络/时钟。
没有执行实际浏览器 UI 验收、独立金融模型审查或 Agent 行为验收。

## 网页输入与错误契约

`tryRunSimulation(input: unknown, options?: unknown)` 用于 JSON/表单接入，返回：

```ts
{ ok: true, value: SimulationResult }
// 或
{ ok: false, error: { code, field, message } }
```

`code` 为 INVALID_INPUT / INVALID_OPTIONS / NUMERIC_FAILURE；`field` 可对应到
输入字段或选项。每次返回首个错误，修正后重新计算。数字字符串、空字符串、null
均不自动转为数值或零。网页在界面边界显式处理单位与数字解析，再调用内核。
未知程序错误仍抛出，避免把代码缺陷误报成输入问题。

`runSimulation` 仍保留抛异常接口；校验异常为 `EngineValidationError`，
其 `issue` 含相同错误结构。安全入口和原接口共用验证及计算实现。
冻结输入的证据与哈希仍由 Node 适配层验证，纯接口不代表通过证据验收。
