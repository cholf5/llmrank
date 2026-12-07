export type Locale = 'zh' | 'en';

export const LOCALES: Locale[] = ['zh', 'en'];
export const DEFAULT_LOCALE: Locale = 'en';

const zh = {
  'meta.title': 'LLM Rank · 大模型天梯榜与对比',
  'meta.description':
    'LLM Rank — 基于 models.dev 规格与独立 benchmark 数据的大模型天梯榜与对比工具。',

  'common.free': '免费',
  'common.colon': '：',
  'common.openWeights': '开放权重',
  'common.closed': '闭源',
  'common.openSource': '开源',
  'common.general': '通用模型',
  'common.providerCount': '{n} 家',
  'common.remove': '移除 {name}',

  'header.home': 'LLM Rank 首页',
  'header.brandSub': 'LLM 天梯榜',
  'header.about': '榜单说明',
  'header.language': '切换语言',

  'hero.titleLine1': '把大模型',
  'hero.titleLine2': '放上天梯。',
  'hero.ledeBefore': '基于 ',
  'hero.ledeAfter':
    ' 的公开规格与价格，再加上 DeepSWE 等独立 benchmark，把 {models} 个通用模型重新排成一座天梯。规格分与实测能力分开呈现，缺失数据不伪造。',
  'hero.featuresAria': '功能',
  'hero.badgeSpec': '规格指数',
  'hero.badgeSwe': 'DeepSWE 实测',
  'hero.badgeCompare': '并排对比',
  'hero.championAria': '查看规格榜首 {name} 的详情',
  'hero.championAriaEmpty': '暂无榜首',
  'hero.championTag': '规格榜首',
  'hero.championDesc': 'models.dev 收录的通用大模型。',
  'hero.specIndex': '规格指数',
  'hero.context': '上下文',
  'hero.inputOutput': '输入 / 输出',
  'hero.providers': '渠道',
  'hero.released': '发布',
  'hero.viewDetail': '查看详情 →',
  'hero.loading': '正在读取模型数据…',
  'hero.overviewAria': '数据概览',
  'hero.statModels': '收录模型',
  'hero.statModelsSub': '去重后的通用模型',
  'hero.statLabs': '覆盖实验室',
  'hero.statLabsSub': '模型厂商 / 研究机构',
  'hero.statProviders': '接入渠道',
  'hero.statProvidersSub': 'models.dev 供应商',
  'hero.statContext': '最长上下文',
  'hero.statContextSub': 'tokens',

  'toolbar.sectionAria': '筛选与排序',
  'toolbar.searchPlaceholder': '搜索模型、实验室…',
  'toolbar.searchAria': '搜索模型或实验室',
  'toolbar.metricAria': '排序指标',
  'toolbar.labsAria': '常用实验室',
  'toolbar.all': '全部',
  'toolbar.labCount': '{count} 个模型',
  'toolbar.labSr': '实验室',
  'toolbar.allLabs': '全部实验室（{n}）',
  'toolbar.priceSr': '混合价格区间',
  'toolbar.openSource': '开源',
  'toolbar.measuredOnly': '只看有实测',
  'toolbar.measuredOnlyCount': '只看有实测：{count} 个模型',
  'toolbar.ascAria': '当前升序，点击切换为降序',
  'toolbar.descAria': '当前降序，点击切换为升序',
  'toolbar.filtered': '已筛选',
  'toolbar.clearAll': '清除全部',
  'toolbar.queryBit': '关键词：{q}',

  'price.all': '全部价格',
  'price.free': '免费',
  'price.low': '≤ $0.5',
  'price.mid': '$0.5 – $5',
  'price.high': '$5 – $20',
  'price.ultra': '> $20',

  'cap.reasoning.label': '推理',
  'cap.reasoning.short': '推理',
  'cap.tool.label': '工具调用',
  'cap.tool.short': '工具',
  'cap.structured.label': '结构化输出',
  'cap.structured.short': '结构化',
  'cap.vision.label': '视觉输入',
  'cap.vision.short': '视觉',
  'cap.stateOn': '支持',
  'cap.stateOff': '不支持',

  'ladder.tierCount': '{count} 个模型',
  'ladder.openTag': '开源',
  'ladder.providerCount': '{n} 个渠道',
  'ladder.deepsweTitle': 'DeepSWE v1.1：长链路调试基准',
  'ladder.measuredTag': '实测 {n}/{total}',
  'ladder.measuredTitle': '已收录 {n} / {total} 项实测基准',
  'ladder.context': '上下文',
  'ladder.pricePerM': '价格 /M',
  'ladder.providers': '渠道',
  'ladder.remove': '移出对比',
  'ladder.add': '加入对比',
  'ladder.emptyTitle': '没有匹配的模型',
  'ladder.emptyBody': '试试放宽价格区间、取消能力筛选，或换一个关键词。',
  'ladder.resetFilters': '重置筛选',

  'app.skip': '跳到榜单',
  'app.legendValue': 'S–D · 性价比分位',
  'app.legendScore': 'T0–T5 · 规格指数',
  'app.legendSwe': 'DeepSWE v1.1 · 实测',
  'app.legendPrice': 'USD / 1M tokens',
  'app.toastMax': '最多同时对比 4 个模型',
  'app.footerSource': '数据来源',
  'app.footerNote': '· Benchmark 来源见模型详情 · 本站不是 models.dev 官方项目',
  'app.footerStack': 'MIT · React + Vite + TypeScript',

  'tray.label': '对比清单',
  'tray.clear': '清空',
  'tray.needTwoTitle': '至少选择 2 个模型才能对比',
  'tray.openTitle': '打开并排对比',
  'tray.needMore': '再选 {n} 个',
  'tray.compare': '对比模型',

  'compare.title': '模型对比',
  'compare.close': '关闭对比',
  'compare.blended': '混合价',
  'compare.reference': '参照',
  'compare.setReference': '设为参照',
  'compare.profile': '六维规格画像',
  'compare.profileNote': '固定刻度，跨模型可比',
  'compare.metric': '指标',
  'compare.supported': '支持',
  'compare.note':
    '绿色 = 当前行最优；百分比为相对「参照模型」的差异。价格越低越优，上下文与输出越高越优。DeepSWE 仅覆盖部分模型，缺失显示 —。',

  'compare.row.score': '规格指数',
  'compare.row.deepswe': 'DeepSWE v1.1',
  'compare.row.value': '性价比',
  'compare.row.ctx': '上下文',
  'compare.row.out': '最大输出',
  'compare.row.priceIn': '输入价 /M',
  'compare.row.priceOut': '输出价 /M',
  'compare.row.blend': '混合价 /M',
  'compare.row.cache': '缓存读取 /M',
  'compare.row.providers': '渠道覆盖',
  'compare.row.knowledge': '知识截止',
  'compare.row.release': '发布',
  'compare.row.reasoning': '推理',
  'compare.row.tool': '工具调用',
  'compare.row.structured': '结构化输出',
  'compare.row.vision': '视觉输入',
  'compare.row.open': '开放权重',
  'compare.row.inModalities': '输入模态',
  'compare.row.outModalities': '输出模态',
  'compare.row.reasoningOptions': '推理选项',

  'detail.close': '关闭详情',
  'detail.ga': '正式',
  'detail.specIndex': '规格指数',
  'detail.value': '性价比',
  'detail.sectionParts': '指数构成',
  'detail.sectionSpecs': '规格',
  'detail.sectionBench': '实测能力',
  'detail.benchCoverage': '{n} / {total} 项已收录',
  'detail.benchBreakdown': '分项',
  'detail.benchPending': '待同步',
  'detail.benchMissing': '未收录',
  'detail.benchNote':
    'Benchmark 数据来自对应榜单的公开结果，按来源与日期标注；不同 scaffold 的分数不可直接比较。',
  'detail.sectionCaps': '能力与模态',
  'detail.repNote':
    '报价样本来自 {provider}；不同渠道价格可能不同。规格指数由公开规格推导，不是基准测试成绩。',

  'part.ctx': '上下文',
  'part.out': '输出上限',
  'part.price': '价格定位',
  'part.recency': '新近度',
  'part.caps': '能力标记',
  'part.knowledge': '知识截止',
  'part.ecosystem': '渠道生态',

  'spec.context': '上下文',
  'spec.maxOutput': '最大输出',
  'spec.priceIn': '输入价 /M',
  'spec.priceOut': '输出价 /M',
  'spec.blend': '混合价 /M',
  'spec.cache': '缓存读取 /M',
  'spec.providers': '渠道覆盖',
  'spec.knowledge': '知识截止',
  'spec.release': '发布',
  'spec.updated': '更新',

  'about.title': '这座天梯是怎么排的',
  'about.close': '关闭说明',
  'about.sourceTitle': '数据来源',
  'about.sourceBodyBefore': '模型名称、上下文、价格、能力标记、发布时间等字段来自 ',
  'about.sourceBodyAfter':
    ' 的公开 API。原始条目按 canonical model 去重，只保留输出文本的通用对话模型；绘图、视频、语音、向量化、重排序、OCR、检测、审核等专用模型不进入天梯。',
  'about.sourceSnapshot':
    '当前快照：{asOf}，共 {models} 个模型、{labs} 家实验室、{providers} 个渠道。',
  'about.indexTitle': '规格指数',
  'about.indexBody':
    'models.dev 不提供跑分或 Elo。这里的“规格指数”不是实测能力，而是由公开规格推导的选型参考分。各分项先归一化到 0–100，再按权重相加：',
  'about.indexFine':
    '价格定位使用对数尺度，价格越高得分越高——它只是“模型档位”的代理信号，并不代表更贵一定更强。上下文、输出、新近度与知识截止同样使用对数或时间归一化。',
  'about.benchTitle': '实测能力',
  'about.benchBody': '实测能力独立于规格指数，避免 benchmark 覆盖不足时把缺失当 0 分。当前接入：',
  'about.benchFine':
    'Benchmark 分数来自对应榜单的公开结果，按来源与日期标注；不同 scaffold、采样设置与题集版本不可直接比较。缺失分数时，未上榜的模型显示 “未收录”，尚未接入的榜单显示 “待同步”，都不会参与排名。',
  'about.valueTitle': '性价比',
  'about.valueBody':
    '性价比 = 能力分 ÷ 混合价，其中混合价 =（输入价 × 3 + 输出价）÷ 4，按 3:1 的输入/输出用量估算。性价比分是数据集内的百分位排名，最高为 100；×N 表示相对中位模型的倍数。免费模型按 $0.05 的地板价计算，避免除零。',
  'about.updateTitle': '数据更新',
  'about.updateBefore':
    'GitHub Pages 是纯静态托管，数据更新通过 GitHub Actions 完成：定时或手动触发数据同步脚本，重新生成 ',
  'about.updateBetween': ' 与 ',
  'about.updateAfter': '，校验通过后重新构建并部署。同步失败时保留上一版数据，不发布半成品。',
  'about.readTitle': '怎么读',
  'about.read.1.title': '规格指数',
  'about.read.1.body': '快速找规格最全、定位最高的模型。',
  'about.read.2.title': 'DeepSWE 能力榜',
  'about.read.2.body': '只看有实测数据的模型，缺失显示 —。',
  'about.read.3.title': '性价比天梯',
  'about.read.3.body': '预算敏感、批量调用场景。',
  'about.read.4.title': '比较',
  'about.read.4.body': '点行尾的 + 加入清单，最多 4 个；可设参照模型。',
  'about.updated': '数据更新',
  'about.visit': '查看 models.dev',

  'coverage.partial': '部分覆盖',
  'coverage.pending': '待同步',
  'coverage.complete': '完整',

  'weight.ctx': '上下文',
  'weight.out': '输出上限',
  'weight.price': '价格定位',
  'weight.recency': '新近度',
  'weight.caps': '能力标记',
  'weight.knowledge': '知识截止',
  'weight.ecosystem': '渠道生态',

  'radar.aria': '六维规格画像雷达图',
  'radar.score': '规格',
  'radar.ctx': '上下文',
  'radar.out': '输出',
  'radar.value': '性价比',
  'radar.caps': '能力',
  'radar.eco': '生态',

  'tier.T0.label': '超旗舰',
  'tier.T1.label': '旗舰',
  'tier.T2.label': '高端',
  'tier.T3.label': '主流',
  'tier.T4.label': '实用',
  'tier.T5.label': '轻量',
  'tier.S.label': '极致性价比',
  'tier.A.label': '高性价比',
  'tier.B.label': '性价比之选',
  'tier.C.label': '均衡',
  'tier.D.label': '低性价比',

  'metric.score.tab': '规格',
  'metric.score.title': '规格指数',
  'metric.score.sub': '规格指数：由上下文、输出、价格定位、能力与生态加权得出，是选型参考，不是实测能力。',
  'metric.deepswe.tab': 'DeepSWE',
  'metric.deepswe.title': 'DeepSWE 能力榜',
  'metric.deepswe.sub': 'DeepSWE v1.1 长链路调试基准；当前为 top-10 快照，仅显示有分数的模型。',
  'metric.value.tab': '性价比',
  'metric.value.title': '性价比天梯',
  'metric.value.sub': '能力分 ÷ 混合价，按数据集内百分位排名；适合预算敏感的批量调用。',
  'metric.ctx.tab': '上下文',
  'metric.ctx.title': '上下文长度榜',
  'metric.ctx.sub': '上下文窗口越大，一次能装下的文档、代码与对话越多。',
  'metric.out.tab': '输出',
  'metric.out.title': '输出上限榜',
  'metric.out.sub': '单次最大输出 tokens；长文生成、代码重构更依赖这一项。',
  'metric.priceIn.tab': '输入价',
  'metric.priceIn.title': '输入价格榜',
  'metric.priceIn.sub':
    '每 100 万输入 tokens 的价格，越低越靠前；条形越长表示越便宜，免费模型置顶。',
  'metric.priceOut.tab': '输出价',
  'metric.priceOut.title': '输出价格榜',
  'metric.priceOut.sub': '每 100 万输出 tokens 的价格，越低越靠前；条形越长表示越便宜。',
  'metric.release.tab': '最新',
  'metric.release.title': '最新发布',
  'metric.release.sub': '按 models.dev 记录的首次发布日期排序，越新越靠前。',
  'metric.providers.tab': '渠道',
  'metric.providers.title': '渠道覆盖榜',
  'metric.providers.sub': 'models.dev 中提供该模型的供应商数量，反映可获得性与生态覆盖。',

  'bench.deepswe-1.1.description':
    '长链路调试任务：根因藏在可见症状的多层之外。avg@3，含 cost/task 与耗时。',
  'bench.swe-bench-verified.description':
    '500 个人工验证的 GitHub issue 修复任务，数据来自官方 leaderboards.json。采用 mini-SWE-agent 最新大版本（当前 v2.x）的 bash-only 结果；其他 scaffold 与 v1.x 不合并。',
  'bench.lmarena-elo.description':
    '人类盲测偏好分（Arena score / Bradley–Terry），数据来自 lmarena-ai/leaderboard-dataset。取自 text arena、style control、overall 类别；同一模型有多个推理档位时优先默认配置，其次 High/Thinking。',
  'bench.lmarena.cat.coding': '编码',
  'bench.lmarena.cat.math': '数学',
  'bench.lmarena.cat.hard': '高难题',
  'bench.lmarena.cat.if': '指令遵循',
  'bench.lmarena.cat.creative': '创意写作',
  'bench.lmarena.cat.chinese': '中文',
  'bench.livebench.description':
    '长链路综合基准：Long Agentic、Reasoning、Coding、Browser、Data Analysis、Research、Design 七个 suite 的加权均值。每个 suite 为 0–100；缺失 suite 不计入。',
  'bench.livebench.cat.long_agentic': '长链路 Agent',
  'bench.livebench.cat.reasoning': '推理',
  'bench.livebench.cat.coding': '编码',
  'bench.livebench.cat.browser': '浏览器',
  'bench.livebench.cat.data_analysis': '数据分析',
  'bench.livebench.cat.research': '研究',
  'bench.livebench.cat.design': '设计',
  'bench.bfcl.description':
    'Berkeley Function Calling Leaderboard V4 总体准确率。只采用原生 function-calling (FC) 结果；Prompt 模式不混入。覆盖 Non-Live、Live、多轮、Web Search 与 Memory 分项。',
  'bench.bfcl.cat.non_live': '非实时',
  'bench.bfcl.cat.live': '实时',
  'bench.bfcl.cat.multi_turn': '多轮',
  'bench.bfcl.cat.web_search': '网页搜索',
  'bench.bfcl.cat.memory': '记忆',
} as const;

export type MessageKey = keyof typeof zh;

const en: Record<MessageKey, string> = {
  'meta.title': 'LLM Rank · LLM leaderboard and comparison',
  'meta.description':
    'LLM Rank — an open-source LLM leaderboard and comparison tool built on models.dev specs and independent benchmark data.',

  'common.free': 'Free',
  'common.colon': ': ',
  'common.openWeights': 'Open weights',
  'common.closed': 'Closed',
  'common.openSource': 'Open source',
  'common.general': 'General model',
  'common.providerCount': '{n} providers',
  'common.remove': 'Remove {name}',

  'header.home': 'LLM Rank home',
  'header.brandSub': 'LEADERBOARD',
  'header.about': 'About',
  'header.language': 'Switch language',

  'hero.titleLine1': 'Every model,',
  'hero.titleLine2': 'on the ladder.',
  'hero.ledeBefore': 'Public specs and prices from ',
  'hero.ledeAfter':
    ', plus independent benchmarks such as DeepSWE, turn {models} general-purpose models into one ladder. The spec index and measured capability stay separate; missing data is never invented.',
  'hero.featuresAria': 'Features',
  'hero.badgeSpec': 'Spec index',
  'hero.badgeSwe': 'DeepSWE measured',
  'hero.badgeCompare': 'Side-by-side compare',
  'hero.championAria': 'View details for {name}, the spec leader',
  'hero.championAriaEmpty': 'No leader yet',
  'hero.championTag': 'Spec leader',
  'hero.championDesc': 'A general-purpose model listed on models.dev.',
  'hero.specIndex': 'Spec index',
  'hero.context': 'Context',
  'hero.inputOutput': 'Input / output',
  'hero.providers': 'Providers',
  'hero.released': 'Released',
  'hero.viewDetail': 'View details →',
  'hero.loading': 'Loading model data…',
  'hero.overviewAria': 'Dataset overview',
  'hero.statModels': 'Models',
  'hero.statModelsSub': 'Deduplicated general models',
  'hero.statLabs': 'Labs',
  'hero.statLabsSub': 'Model labs and research groups',
  'hero.statProviders': 'Providers',
  'hero.statProvidersSub': 'models.dev providers',
  'hero.statContext': 'Longest context',
  'hero.statContextSub': 'tokens',

  'toolbar.sectionAria': 'Filters and sorting',
  'toolbar.searchPlaceholder': 'Search models, labs…',
  'toolbar.searchAria': 'Search models or labs',
  'toolbar.metricAria': 'Sort by metric',
  'toolbar.labsAria': 'Frequently used labs',
  'toolbar.all': 'All',
  'toolbar.labCount': '{count} models',
  'toolbar.labSr': 'Lab',
  'toolbar.allLabs': 'All labs ({n})',
  'toolbar.priceSr': 'Blended price range',
  'toolbar.openSource': 'Open source',
  'toolbar.measuredOnly': 'Measured only',
  'toolbar.measuredOnlyCount': 'Measured only: {count} models',
  'toolbar.ascAria': 'Sorted ascending — click for descending',
  'toolbar.descAria': 'Sorted descending — click for ascending',
  'toolbar.filtered': 'Filtered',
  'toolbar.clearAll': 'Clear all',
  'toolbar.queryBit': 'Search: {q}',

  'price.all': 'All prices',
  'price.free': 'Free',
  'price.low': '≤ $0.5',
  'price.mid': '$0.5 – $5',
  'price.high': '$5 – $20',
  'price.ultra': '> $20',

  'cap.reasoning.label': 'Reasoning',
  'cap.reasoning.short': 'Reasoning',
  'cap.tool.label': 'Tool use',
  'cap.tool.short': 'Tools',
  'cap.structured.label': 'Structured output',
  'cap.structured.short': 'Structured',
  'cap.vision.label': 'Vision input',
  'cap.vision.short': 'Vision',
  'cap.stateOn': 'supported',
  'cap.stateOff': 'not supported',

  'ladder.tierCount': '{count} models',
  'ladder.openTag': 'Open',
  'ladder.providerCount': '{n} providers',
  'ladder.deepsweTitle': 'DeepSWE v1.1: long-horizon debugging benchmark',
  'ladder.measuredTag': '{n}/{total} measured',
  'ladder.measuredTitle': '{n} of {total} benchmarks covered',
  'ladder.context': 'Context',
  'ladder.pricePerM': 'Price /M',
  'ladder.providers': 'Providers',
  'ladder.remove': 'Remove from comparison',
  'ladder.add': 'Add to comparison',
  'ladder.emptyTitle': 'No models match',
  'ladder.emptyBody': 'Try a wider price band, fewer capability filters, or another keyword.',
  'ladder.resetFilters': 'Reset filters',

  'app.skip': 'Skip to ranking',
  'app.legendValue': 'S–D · value percentile',
  'app.legendScore': 'T0–T5 · spec index',
  'app.legendSwe': 'DeepSWE v1.1 · measured',
  'app.legendPrice': 'USD / 1M tokens',
  'app.toastMax': 'Compare up to 4 models at once',
  'app.footerSource': 'Data from',
  'app.footerNote': '· Benchmark sources in model details · Not an official models.dev project',
  'app.footerStack': 'MIT · React + Vite + TypeScript',

  'tray.label': 'Compare list',
  'tray.clear': 'Clear',
  'tray.needTwoTitle': 'Select at least 2 models to compare',
  'tray.openTitle': 'Open side-by-side comparison',
  'tray.needMore': 'Select {n} more',
  'tray.compare': 'Compare models',

  'compare.title': 'Compare models',
  'compare.close': 'Close comparison',
  'compare.blended': 'Blended',
  'compare.reference': 'Reference',
  'compare.setReference': 'Set as reference',
  'compare.profile': 'Six-axis spec profile',
  'compare.profileNote': 'Fixed scale, comparable across models',
  'compare.metric': 'Metric',
  'compare.supported': 'Supported',
  'compare.note':
    'Green marks the best value in a row; percentages are deltas against the reference model. Lower price is better; higher context and output are better. DeepSWE covers only some models; missing values show —.',

  'compare.row.score': 'Spec index',
  'compare.row.deepswe': 'DeepSWE v1.1',
  'compare.row.value': 'Value',
  'compare.row.ctx': 'Context',
  'compare.row.out': 'Max output',
  'compare.row.priceIn': 'Input price /M',
  'compare.row.priceOut': 'Output price /M',
  'compare.row.blend': 'Blended price /M',
  'compare.row.cache': 'Cache read /M',
  'compare.row.providers': 'Provider coverage',
  'compare.row.knowledge': 'Knowledge cutoff',
  'compare.row.release': 'Released',
  'compare.row.reasoning': 'Reasoning',
  'compare.row.tool': 'Tool use',
  'compare.row.structured': 'Structured output',
  'compare.row.vision': 'Vision input',
  'compare.row.open': 'Open weights',
  'compare.row.inModalities': 'Input modalities',
  'compare.row.outModalities': 'Output modalities',
  'compare.row.reasoningOptions': 'Reasoning options',

  'detail.close': 'Close details',
  'detail.ga': 'GA',
  'detail.specIndex': 'Spec index',
  'detail.value': 'Value',
  'detail.sectionParts': 'Index composition',
  'detail.sectionSpecs': 'Specs',
  'detail.sectionBench': 'Measured capability',
  'detail.benchCoverage': '{n} / {total} covered',
  'detail.benchBreakdown': 'Categories',
  'detail.benchPending': 'Pending sync',
  'detail.benchMissing': 'Not covered',
  'detail.benchNote':
    'Benchmark scores are public results from the listed leaderboards, labelled with source and date. Scores from different scaffolds are not directly comparable.',
  'detail.sectionCaps': 'Capabilities and modalities',
  'detail.repNote':
    'Prices are sampled from {provider}; other providers may differ. The spec index is derived from public specs, not a benchmark result.',

  'part.ctx': 'Context',
  'part.out': 'Max output',
  'part.price': 'Price positioning',
  'part.recency': 'Recency',
  'part.caps': 'Capabilities',
  'part.knowledge': 'Knowledge cutoff',
  'part.ecosystem': 'Provider ecosystem',

  'spec.context': 'Context',
  'spec.maxOutput': 'Max output',
  'spec.priceIn': 'Input price /M',
  'spec.priceOut': 'Output price /M',
  'spec.blend': 'Blended price /M',
  'spec.cache': 'Cache read /M',
  'spec.providers': 'Provider coverage',
  'spec.knowledge': 'Knowledge cutoff',
  'spec.release': 'Released',
  'spec.updated': 'Updated',

  'about.title': 'How this ladder is built',
  'about.close': 'Close',
  'about.sourceTitle': 'Data sources',
  'about.sourceBodyBefore':
    'Model names, context, prices, capability flags and release dates come from the public API at ',
  'about.sourceBodyAfter':
    '. Entries are deduplicated by canonical model; only general chat models that output text are kept. Image, video, audio, embedding, reranker, OCR, detection and moderation models are excluded.',
  'about.sourceSnapshot':
    'Current snapshot: {asOf} — {models} models, {labs} labs, {providers} providers.',
  'about.indexTitle': 'Spec index',
  'about.indexBody':
    'models.dev publishes no benchmarks or Elo. The spec index is not a measured capability but a selection aid derived from public specs. Each component is normalized to 0–100, then weighted:',
  'about.indexFine':
    'Price positioning uses a log scale and scores higher prices higher — it is a proxy for model class, not a claim that expensive models are better. Context, output, recency and knowledge cutoff are normalized by log or time as well.',
  'about.benchTitle': 'Measured capability',
  'about.benchBody':
    'Measured capability is kept separate from the spec index, so sparse benchmark coverage is never scored as zero. Currently connected:',
  'about.benchFine':
    'Benchmark scores are public results from the listed leaderboards, labelled with source and date. Different scaffolds, sampling settings and dataset versions are not directly comparable. A model without a score shows “Not covered”; a leaderboard not yet integrated shows “Pending sync”. Neither takes part in the ranking.',
  'about.valueTitle': 'Value',
  'about.valueBody':
    'Value = capability score ÷ blended price, where blended price = (input × 3 + output) ÷ 4, assuming a 3:1 input/output usage mix. The value score is a percentile rank within the dataset, 100 at the top; ×N is the multiple over the median model. Free models use a $0.05 price floor to avoid division by zero.',
  'about.updateTitle': 'Data updates',
  'about.updateBefore':
    'GitHub Pages is static hosting, so data updates run in GitHub Actions: a scheduled or manual sync regenerates ',
  'about.updateBetween': ' and ',
  'about.updateAfter':
    ', validates them, then rebuilds and deploys. If a sync fails, the previous data stays live — no half-finished release.',
  'about.readTitle': 'How to read it',
  'about.read.1.title': 'Spec index',
  'about.read.1.body': 'Find the models with the fullest specs and the highest positioning.',
  'about.read.2.title': 'DeepSWE capability ladder',
  'about.read.2.body': 'Only models with measured results; missing values show —.',
  'about.read.3.title': 'Value ladder',
  'about.read.3.body': 'For budget-sensitive, high-volume workloads.',
  'about.read.4.title': 'Compare',
  'about.read.4.body':
    'Click + at the end of a row to add up to 4 models; set one as the reference.',
  'about.updated': 'Data updated',
  'about.visit': 'Visit models.dev',

  'coverage.partial': 'Partial coverage',
  'coverage.pending': 'Pending sync',
  'coverage.complete': 'Complete',

  'weight.ctx': 'Context window',
  'weight.out': 'Max output',
  'weight.price': 'Price positioning',
  'weight.recency': 'Recency',
  'weight.caps': 'Capabilities',
  'weight.knowledge': 'Knowledge cutoff',
  'weight.ecosystem': 'Provider ecosystem',

  'radar.aria': 'Six-axis spec profile radar chart',
  'radar.score': 'Spec',
  'radar.ctx': 'Context',
  'radar.out': 'Output',
  'radar.value': 'Value',
  'radar.caps': 'Capability',
  'radar.eco': 'Ecosystem',

  'tier.T0.label': 'Frontier',
  'tier.T1.label': 'Flagship',
  'tier.T2.label': 'High-end',
  'tier.T3.label': 'Mainstream',
  'tier.T4.label': 'Practical',
  'tier.T5.label': 'Lightweight',
  'tier.S.label': 'Best value',
  'tier.A.label': 'Great value',
  'tier.B.label': 'Good value',
  'tier.C.label': 'Balanced',
  'tier.D.label': 'Low value',

  'metric.score.tab': 'Spec',
  'metric.score.title': 'Spec index',
  'metric.score.sub':
    'Weighted blend of context, output, price positioning, capabilities and ecosystem; a selection aid, not a measured capability score.',
  'metric.deepswe.tab': 'DeepSWE',
  'metric.deepswe.title': 'DeepSWE capability ladder',
  'metric.deepswe.sub':
    'DeepSWE v1.1 long-horizon debugging benchmark; currently a top-10 snapshot, only scored models are shown.',
  'metric.value.tab': 'Value',
  'metric.value.title': 'Value ladder',
  'metric.value.sub':
    'Capability score ÷ blended price, ranked by percentile within the dataset; suited to budget-sensitive batch workloads.',
  'metric.ctx.tab': 'Context',
  'metric.ctx.title': 'Context window ladder',
  'metric.ctx.sub':
    'A larger context window fits more documents, code and conversation in one pass.',
  'metric.out.tab': 'Output',
  'metric.out.title': 'Max output ladder',
  'metric.out.sub':
    'Maximum output tokens per call; long-form generation and code refactors depend on it.',
  'metric.priceIn.tab': 'Input price',
  'metric.priceIn.title': 'Input price ladder',
  'metric.priceIn.sub':
    'Price per 1M input tokens, cheapest first; a longer bar means cheaper, free models on top.',
  'metric.priceOut.tab': 'Output price',
  'metric.priceOut.title': 'Output price ladder',
  'metric.priceOut.sub': 'Price per 1M output tokens, cheapest first; a longer bar means cheaper.',
  'metric.release.tab': 'Newest',
  'metric.release.title': 'Newest releases',
  'metric.release.sub': 'Sorted by the first release date recorded on models.dev, newest first.',
  'metric.providers.tab': 'Providers',
  'metric.providers.title': 'Provider coverage ladder',
  'metric.providers.sub':
    'Number of providers offering the model on models.dev, reflecting availability and ecosystem reach.',

  'bench.deepswe-1.1.description':
    'Long-horizon debugging tasks where the root cause sits several layers beyond the visible symptom. avg@3, with cost/task and latency.',
  'bench.swe-bench-verified.description':
    '500 human-verified GitHub issue fixes from the official leaderboards.json. Uses the latest mini-SWE-agent major series (currently v2.x), bash-only; other scaffolds and v1.x are not merged.',
  'bench.lmarena-elo.description':
    'Human blind-preference score (Arena score / Bradley–Terry) from the lmarena-ai/leaderboard-dataset. text arena, style control, overall; when a model has several reasoning levels, the default configuration comes first, then High/Thinking.',
  'bench.lmarena.cat.coding': 'Coding',
  'bench.lmarena.cat.math': 'Math',
  'bench.lmarena.cat.hard': 'Hard prompts',
  'bench.lmarena.cat.if': 'Instruction following',
  'bench.lmarena.cat.creative': 'Creative writing',
  'bench.lmarena.cat.chinese': 'Chinese',
  'bench.livebench.description':
    'Long-horizon benchmark: weighted mean of the Long Agentic, Reasoning, Coding, Browser, Data Analysis, Research and Design suites. Each suite is 0–100; missing suites are left out.',
  'bench.livebench.cat.long_agentic': 'Long Agentic',
  'bench.livebench.cat.reasoning': 'Reasoning',
  'bench.livebench.cat.coding': 'Coding',
  'bench.livebench.cat.browser': 'Browser',
  'bench.livebench.cat.data_analysis': 'Data Analysis',
  'bench.livebench.cat.research': 'Research',
  'bench.livebench.cat.design': 'Design',
  'bench.bfcl.description':
    'Berkeley Function Calling Leaderboard V4 overall accuracy. Uses native function-calling (FC) rows only; prompt-mode rows are not merged. Includes Non-Live, Live, multi-turn, web search and memory breakdowns.',
  'bench.bfcl.cat.non_live': 'Non-Live',
  'bench.bfcl.cat.live': 'Live',
  'bench.bfcl.cat.multi_turn': 'Multi-Turn',
  'bench.bfcl.cat.web_search': 'Web Search',
  'bench.bfcl.cat.memory': 'Memory',
};

export const MESSAGES: Record<Locale, Record<MessageKey, string>> = { zh, en };

export type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

export function translate(
  locale: Locale,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const text = MESSAGES[locale]?.[key] ?? MESSAGES[DEFAULT_LOCALE][key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** First supported language in the browser's ordered preference list. */
export function localeFromLanguages(languages: readonly string[]): Locale {
  for (const language of languages) {
    const tag = language.trim().toLowerCase();
    if (tag === 'zh' || tag.startsWith('zh-')) return 'zh';
    if (tag === 'en' || tag.startsWith('en-')) return 'en';
  }
  return DEFAULT_LOCALE;
}

/** Locale implied by the browser's preference list, ignoring the URL. */
export function browserLocale(): Locale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language ?? ''];
  return localeFromLanguages(languages);
}

export function detectLocale(): Locale {
  try {
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    const fromHash = hash.get('lang');
    if (fromHash === 'zh' || fromHash === 'en') return fromHash;
  } catch {
    // Ignore environments without a location object.
  }

  return browserLocale();
}

export function localeLang(locale: Locale): string {
  return locale === 'zh' ? 'zh-CN' : 'en';
}

export function compareLocale(locale: Locale): string {
  return locale === 'zh' ? 'zh-Hans-CN' : 'en';
}
