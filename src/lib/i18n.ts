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
  'header.repo': 'GitHub 仓库',

  'masthead.kicker': '公开大模型榜单',
  'masthead.title': '大模型天梯榜',
  'masthead.ledeBefore': '把 {models} 个通用模型放在同一条尺子上：首页按 LMArena Agent Arena 智能体实测指数排序，规格来自 ',
  'masthead.ledeAfter':
    '；没有实测分数的模型不上能力榜，规格指数仅作参考。',

  'stat.aria': '数据概览',
  'stat.models': '收录模型',
  'stat.modelsSub': '去重后的通用模型',
  'stat.labs': '覆盖实验室',
  'stat.labsSub': '厂商 / 研究机构',
  'stat.providers': '接入渠道',
  'stat.providersSub': 'models.dev 供应商',
  'stat.context': '最长上下文',
  'stat.contextSub': 'tokens',

  'toolbar.sectionAria': '筛选与排序',
  'toolbar.searchPlaceholder': '搜索模型、实验室…',
  'toolbar.searchAria': '搜索模型或实验室',
  'toolbar.metricAria': '排序指标',
  'toolbar.labsAria': '常用实验室',
  'toolbar.all': '全部',
  'toolbar.labCount': '{count} 行',
  'toolbar.labSr': '实验室',
  'toolbar.allLabs': '全部实验室（{n}）',
  'toolbar.moreLabs': '更多（{n}）',
  'toolbar.lessLabs': '收起',
  'toolbar.priceSr': '混合价格区间',
  'toolbar.openSource': '开源',
  'toolbar.measuredOnly': '只看有实测',
  'toolbar.measuredOnlyCount': '只看有实测：{count} 条结果',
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
  'ladder.rankTitle': '总榜名次，不随筛选变化',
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
  'ladder.removeNamed': '从对比中移除 {name}',
  'ladder.addNamed': '将 {name} 加入对比',
  'ladder.beta': 'Beta 版',
  'ladder.alpha': 'Alpha 版',
  'ladder.contextShort': '上下文',
  'ladder.priceShort': '价格/M',
  'ladder.emptyTitle': '没有匹配的模型',
  'ladder.emptyBody': '试试放宽价格区间、取消能力筛选，或换一个关键词。',
  'ladder.resetFilters': '重置筛选',

  'app.skip': '跳到榜单',
  'app.legendCapability': '实测 · 无数据不上榜',
  'app.legendAgent': '{view} · 实测 · 每行一个推理档位',
  'app.legendValue': 'S–D · 性价比分位',
  'app.legendScore': 'T0–T5 · 规格参考',
  'app.legendContext': '上下文 tokens · 越长越靠前',
  'app.legendOutput': '最大输出 tokens · 越长越靠前',
  'app.legendRelease': '发布日期 · 越新越靠前',
  'app.legendProviders': '提供商数量 · 越多越靠前',
  'app.legendSwe': 'DeepSWE v1.1 · 实测',
  'app.legendPrice': 'USD / 1M tokens',
  'app.toastMax': '最多同时对比 4 个模型',
  'app.footerSource': '数据来源',
  'app.footerNote': '· Benchmark 来源见模型详情 · 本站不是 models.dev 官方项目',
  'app.footerStack': 'MIT · React + Vite + TypeScript',
  'app.footerRepo': 'GitHub 仓库',

  'tray.label': '对比清单',
  'tray.clear': '清空',
  'tray.needTwoTitle': '至少选择 2 个模型才能对比',
  'tray.openTitle': '打开并排对比',
  'tray.needMore': '再选 {n} 个',
  'tray.compare': '对比模型',

  'compare.title': '模型对比',
  'compare.eyebrow': '并排对比',
  'compare.agentRank': 'Agent 名次 · 共 {total}',
  'compare.agentRankMissing': '无 Agent 榜数据',
  'compare.close': '关闭对比',
  'compare.blended': '混合价',
  'compare.reference': '参照',
  'compare.setReference': '设为参照',
  'compare.profile': '六维能力画像',
  'compare.profileNote': '外圈 = 该榜前列 · 缺数据留空',
  'compare.metric': '指标',
  'compare.supported': '支持',
  'compare.best': '最佳',
  'compare.note':
    '绿色 = 当前行最优；百分比为相对「参照模型」的差异。价格越低越优，上下文与输出越高越优。雷达按各榜百分位绘制，名次为榜内第几 / 该榜模型数；缺数据的维度留空，不按 0 计。',

  'compare.row.score': '规格指数（参考）',
  'compare.row.agent': 'Agent Arena 指数',
  'compare.row.agentCode': 'Agent · 编码',
  'compare.row.agentWork': 'Agent · 工作',
  'compare.row.agentChat': 'Agent · 对话',
  'compare.row.text': '文本竞技场 Elo',
  'compare.row.deepswe': 'DeepSWE v1.1',
  'compare.row.value': 'Arena 性价比',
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
  'detail.specIndex': '规格指数（参考）',
  'detail.variant': '推理档位',
  'detail.costPerTask': '每任务成本',
  'detail.value': 'Arena 性价比',
  'value.unranked': '不参与',
  'detail.sectionParts': '规格参考构成',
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
    '官方报价来自 {provider}；规格指数由公开规格推导，不是基准测试成绩。',
  'detail.repNoteUnpriced':
    '该模型没有厂商官方报价，价格与性价比不参与排名。规格指数由公开规格推导，不是基准测试成绩。',

  'part.ctx': '上下文',
  'part.out': '输出上限',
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
  'about.eyebrow': '方法论',
  'about.close': '关闭说明',
  'about.sourceTitle': '数据来源',
  'about.sourceBodyBefore': '模型名称、上下文、价格、能力标记、发布时间等字段来自 ',
  'about.sourceBodyAfter':
    ' 的公开 API。原始条目按 canonical model 去重，只保留输出文本的通用对话模型；绘图、视频、语音、向量化、重排序、OCR、检测、审核等专用模型不进入天梯。',
  'about.sourceSnapshot':
    '当前快照：{asOf}，共 {models} 个模型、{labs} 家实验室、{providers} 个渠道。',
  'about.indexTitle': '规格指数（参考）',
  'about.indexBody':
    'models.dev 不提供跑分或 Elo。规格指数是由公开规格推导的参考值，不是实测能力，也不是首页主榜；它只在没有实测数据时用于粗略选型。价格不参与计算。各分项先归一化到 0–100，再按权重相加：',
  'about.indexFine':
    '上下文、输出、新近度与知识截止使用对数或时间归一化。价格单独构成价格天梯，只反映成本，不进入任何能力或参考排名。',
  'about.benchTitle': '实测能力（首页主榜：Agent Arena）',
  'about.benchCount': '{count} 条记录',
  'about.benchBody':
    '首页按 LMArena Agent Arena 的能力指数（agent_capability, overall）排序。它测的是模型在真实智能体任务中的表现，官方把每个推理档位（Max / xHigh / High / …）单独排名，本页同样一个档位一行，并附上每任务成本。文本竞技场（text arena）是另一条独立的榜：它测的是开放对话中的人类盲测偏好，适合看“聊天/写作”好不好，不代表智能体任务能力，因此单独保留为一个标签页。DeepSWE、SWE-bench、LiveBench、BFCL 仍出现在模型详情中作为补充证据；没有对应分数的模型不上榜，缺失的分数绝不补零。',
  'about.benchFine':
    '实测分数来自对应榜单的公开结果，按来源与日期标注；不同 scaffold、采样设置与题集版本不可直接比较。原则是正确性优先于完整性：没有数据就没有排名。模型库只包含 models.dev 当前收录的模型，旧模型即使仍有榜上分数也不会被补入；官方榜里找不到 models.dev 对应条目的行会被排除。',
  'about.valueTitle': '性价比（Arena Agent）',
  'about.valueBody':
    '性价比 = LMArena Agent Arena 综合分 ÷ 厂商第一方混合价，其中混合价 =（输入价 × 3 + 输出价）÷ 4，按 3:1 的输入/输出用量估算。价格只取厂商自己的当前官方报价，第三方转售和已下架的条目都不参与，官方免费端点按 Free 显示；同一模型有多个官方 SKU 时取与模型对应的那一条。只有同时具备 Arena 综合分和官方付费报价的模型才进入排名；免费、没有官方报价或未上 Arena 的模型不上榜。性价比分是数据集内的百分位排名，×N 表示相对中位模型的倍数。',
  'about.updateTitle': '数据更新',
  'about.updateBefore':
    'GitHub Pages 是纯静态托管，数据更新通过 GitHub Actions 完成：定时或手动触发数据同步脚本，重新生成 ',
  'about.updateBetween': ' 与 ',
  'about.updateAfter': '，校验通过后重新构建并部署。同步失败时保留上一版数据，不发布半成品。',
  'about.readTitle': '怎么读',
  'about.read.1.title': 'Agent Arena（首页）',
  'about.read.1.body': '首页按 LMArena Agent Arena 能力指数排序，一个推理档位一行；文本竞技场在单独的标签页里，它是开放对话的人类偏好分，不是智能体任务分。',
  'about.read.2.title': '规格参考',
  'about.read.2.body': '没有实测数据时，用规格指数做粗略参考；它不是能力分。',
  'about.read.3.title': '性价比（Arena Agent）',
  'about.read.3.body': 'Arena Agent 综合分 ÷ 厂商官方混合价；预算敏感、批量调用时看这一列。未上 Arena 或没有官方报价的模型不参与。',
  'about.read.4.title': '价格天梯',
  'about.read.4.body': '只按混合价排序，价格越高越靠前；与能力排名完全分开。',
  'about.read.5.title': '比较',
  'about.read.5.body': '点行尾的 + 加入清单，最多 4 个；可设参照模型。',
  'about.updated': '数据更新',
  'about.visit': '查看 models.dev',
  'about.repoTitle': '开源仓库',
  'about.repoBody': '本站以 MIT 许可证开源：榜单逻辑、数据同步脚本与界面都在同一个仓库里。发现数据问题或想参与改进，欢迎在 GitHub 上提 issue 或 PR：',

  'coverage.partial': '部分覆盖',
  'coverage.pending': '待同步',
  'coverage.complete': '完整',

  'weight.ctx': '上下文',
  'weight.out': '输出上限',
  'weight.recency': '新近度',
  'weight.caps': '能力标记',
  'weight.knowledge': '知识截止',
  'weight.ecosystem': '渠道生态',

  'radar.aria': '六维能力画像雷达图',
  'radar.agent': 'Agent 综合',
  'radar.code': 'Agent 编码',
  'radar.text': '文本偏好',
  'radar.value': '性价比',
  'radar.price': '价格',
  'radar.ctx': '上下文',
  'radar.rankCaption': '各维度榜内名次（名次 / 该榜模型数）',
  'radar.rankDimension': '维度',
  'radar.rankCell': '第 {rank} / 共 {total}',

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

  'metric.agent.tab': 'Agent',
  'metric.agent.title': 'LMArena Agent Arena Index',
  'metric.agent.sub':
    '按 Agent Arena 的能力指数排序，一个推理档位一行（Max / xHigh / High / …），并显示每任务成本；下方可切换到编码、工作、对话分域。没有分数的档位不上榜，缺失不补分。',
  'metric.agent.costExtra': '每任务 {cost}',
  'metric.agent.view.overall': '总榜',
  'metric.agent.view.code': '编码',
  'metric.agent.view.work': '工作',
  'metric.agent.view.chat': '对话',
  'metric.agent.code.title': 'Coding Index',
  'metric.agent.code.sub':
    '智能体在编码任务上的表现，使用 Task Completion、Praise vs Complaint、Steerability、Bash Reliability 四项信号；它是 Agent Arena 的分域视图，不是 LiveBench Coding，也不是 Code Arena（WebDev）。',
  'metric.agent.work.title': 'Work Index',
  'metric.agent.work.sub':
    '智能体在知识工作类任务上的表现，同样使用四项信号；适合看多步任务、文件与工具操作的完成质量。',
  'metric.agent.chat.title': 'Chat Index',
  'metric.agent.chat.sub':
    '智能体在对话类任务上的表现，同样使用四项信号；关注多轮沟通与任务澄清，而不是纯聊天偏好。',
  'agent.viewsAria': 'Agent 榜视图',
  'metric.capability.tab': '文本竞技场',
  'metric.capability.title': '{benchmark} · 文本竞技场',
  'metric.capability.sub':
    '开放对话的人类盲测偏好分（文本竞技场），看聊天、写作与通用问答是否讨喜；它不是智能体任务分，所以与首页的 Agent Arena 分开排名。仅显示有分数的模型，缺失不补分。',
  'metric.score.tab': '规格参考',
  'metric.score.title': '规格指数（参考）',
  'metric.score.sub': '由公开规格推导，不是实测能力，只作选型参考；价格不计入。',
  'metric.deepswe.tab': 'DeepSWE',
  'metric.deepswe.title': 'DeepSWE 能力榜',
  'metric.deepswe.sub': 'DeepSWE v1.1 长链路调试基准；当前为 top-10 快照，仅显示有分数的模型。',
  'metric.value.tab': '性价比',
  'metric.value.title': '性价比（Arena Agent）',
  'metric.value.sub':
    'Arena Agent 综合分 ÷ 厂商第一方混合价，按数据集内百分位排名；免费、没有官方报价或未上 Arena 的模型不参与。',
  'metric.blend.tab': '价格',
  'metric.blend.title': '价格天梯',
  'metric.blend.sub':
    '按混合价（输入 × 3 + 输出）÷ 4 从高到低排序，价格越高越靠前；只反映调用成本，不参与能力排名，也不代表能力。',
  'metric.ctx.tab': '上下文',
  'metric.ctx.title': '上下文长度榜',
  'metric.ctx.sub': '上下文窗口越大，一次能装下的文档、代码与对话越多。',
  'metric.out.tab': '输出',
  'metric.out.title': '输出上限榜',
  'metric.out.sub': '单次最大输出 tokens；长文生成、代码重构更依赖这一项。',
  'metric.priceIn.tab': '输入价',
  'metric.priceIn.title': '输入价格榜',
  'metric.priceIn.sub':
    '每 100 万输入 tokens 的价格，越高越靠前；条形越长表示越贵。',
  'metric.priceOut.tab': '输出价',
  'metric.priceOut.title': '输出价格榜',
  'metric.priceOut.sub': '每 100 万输出 tokens 的价格，越高越靠前；条形越长表示越贵。',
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
  'bench.lmarena-agent.description':
    'LMArena Agent Arena 的能力指数（overall），来自 lmarena-ai/leaderboard-dataset 的 agent_capability；每任务成本来自 agent config 的 cost_per_task_p50。官方按推理档位分行，本页同样保留 Max / xHigh / High / Medium / Low 等档位；聊天、编码、工作三个分域可在 Agent 榜下方切换。公开数据集不含每任务耗时字段，因此本页不展示 TIME/TASK，也不做估算。',
  'bench.agent.cat.chat': '聊天',
  'bench.agent.cat.code': '编码',
  'bench.agent.cat.work': '工作',
  'bench.lmarena-elo.description':
    '人类盲测偏好分（Arena score / Bradley–Terry），数据来自 lmarena-ai/leaderboard-dataset。取自 text arena、style control、overall 类别；同一模型有多个推理档位时保留为独立行。',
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
  'header.repo': 'GitHub repository',

  'masthead.kicker': 'OPEN LLM LEADERBOARD',
  'masthead.title': 'LLM Rank',
  'masthead.ledeBefore':
    '{models} general-purpose models on one ruler: the home ladder ranks by the LMArena Agent Arena measured index; specs come from ',
  'masthead.ledeAfter':
    '; models without measured scores stay off the capability ladder, and the spec index is reference only.',

  'stat.aria': 'Dataset overview',
  'stat.models': 'Models',
  'stat.modelsSub': 'General models',
  'stat.labs': 'Labs',
  'stat.labsSub': 'Model labs',
  'stat.providers': 'Providers',
  'stat.providersSub': 'models.dev',
  'stat.context': 'Longest context',
  'stat.contextSub': 'tokens',

  'toolbar.sectionAria': 'Filters and sorting',
  'toolbar.searchPlaceholder': 'Search models, labs…',
  'toolbar.searchAria': 'Search models or labs',
  'toolbar.metricAria': 'Sort by metric',
  'toolbar.labsAria': 'Frequently used labs',
  'toolbar.all': 'All',
  'toolbar.labCount': '{count} rows',
  'toolbar.labSr': 'Lab',
  'toolbar.allLabs': 'All labs ({n})',
  'toolbar.moreLabs': 'More ({n})',
  'toolbar.lessLabs': 'Show less',
  'toolbar.priceSr': 'Blended price range',
  'toolbar.openSource': 'Open source',
  'toolbar.measuredOnly': 'Measured only',
  'toolbar.measuredOnlyCount': 'Measured only: {count} rows',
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
  'ladder.rankTitle': 'Overall rank; unchanged by filters',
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
  'ladder.removeNamed': 'Remove {name} from comparison',
  'ladder.addNamed': 'Add {name} to comparison',
  'ladder.beta': 'Beta',
  'ladder.alpha': 'Alpha',
  'ladder.contextShort': 'ctx',
  'ladder.priceShort': '$/M',
  'ladder.emptyTitle': 'No models match',
  'ladder.emptyBody': 'Try a wider price band, fewer capability filters, or another keyword.',
  'ladder.resetFilters': 'Reset filters',

  'app.skip': 'Skip to ranking',
  'app.legendCapability': 'Measured · unscored models hidden',
  'app.legendAgent': '{view} · measured · one row per reasoning effort',
  'app.legendValue': 'S–D · value percentile',
  'app.legendScore': 'T0–T5 · spec reference',
  'app.legendContext': 'Context tokens · longer first',
  'app.legendOutput': 'Max output tokens · longer first',
  'app.legendRelease': 'Release date · newest first',
  'app.legendProviders': 'Providers · more first',
  'app.legendSwe': 'DeepSWE v1.1 · measured',
  'app.legendPrice': 'USD / 1M tokens',
  'app.toastMax': 'Compare up to 4 models at once',
  'app.footerSource': 'Data from',
  'app.footerNote': '· Benchmark sources in model details · Not an official models.dev project',
  'app.footerStack': 'MIT · React + Vite + TypeScript',
  'app.footerRepo': 'GitHub repository',

  'tray.label': 'Compare list',
  'tray.clear': 'Clear',
  'tray.needTwoTitle': 'Select at least 2 models to compare',
  'tray.openTitle': 'Open side-by-side comparison',
  'tray.needMore': 'Select {n} more',
  'tray.compare': 'Compare models',

  'compare.title': 'Compare models',
  'compare.eyebrow': 'SIDE BY SIDE',
  'compare.agentRank': 'AGENT RANK · OF {total}',
  'compare.agentRankMissing': 'NO AGENT BOARD',
  'compare.close': 'Close comparison',
  'compare.blended': 'Blended',
  'compare.reference': 'Reference',
  'compare.setReference': 'Set as reference',
  'compare.profile': 'Capability profile',
  'compare.profileNote': 'Outer ring = top · gaps stay empty',
  'compare.metric': 'Metric',
  'compare.supported': 'Supported',
  'compare.best': 'best',
  'compare.note':
    'Green marks the best value in a row; percentages are deltas against the reference model. Lower price is better; higher context and output are better. The radar plots each board percentile; ranks read as position / board size, and a missing board stays empty instead of counting as zero.',

  'compare.row.score': 'Spec index (ref)',
  'compare.row.agent': 'Agent Arena index',
  'compare.row.agentCode': 'Agent · coding',
  'compare.row.agentWork': 'Agent · work',
  'compare.row.agentChat': 'Agent · chat',
  'compare.row.text': 'Text arena Elo',
  'compare.row.deepswe': 'DeepSWE v1.1',
  'compare.row.value': 'Arena value',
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
  'detail.specIndex': 'Spec index (ref)',
  'detail.variant': 'Reasoning effort',
  'detail.costPerTask': 'Cost per task',
  'detail.value': 'Arena value',
  'value.unranked': 'Not ranked',
  'detail.sectionParts': 'Spec reference composition',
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
    'The official price comes from {provider}; the spec index is derived from public specs, not a benchmark result.',
  'detail.repNoteUnpriced':
    'The vendor publishes no official price for this model, so it is not ranked on price or value. The spec index is derived from public specs, not a benchmark result.',

  'part.ctx': 'Context',
  'part.out': 'Max output',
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
  'about.eyebrow': 'METHODOLOGY',
  'about.close': 'Close',
  'about.sourceTitle': 'Data sources',
  'about.sourceBodyBefore':
    'Model names, context, prices, capability flags and release dates come from the public API at ',
  'about.sourceBodyAfter':
    '. Entries are deduplicated by canonical model; only general chat models that output text are kept. Image, video, audio, embedding, reranker, OCR, detection and moderation models are excluded.',
  'about.sourceSnapshot':
    'Current snapshot: {asOf} — {models} models, {labs} labs, {providers} providers.',
  'about.indexTitle': 'Spec index (reference)',
  'about.indexBody':
    'models.dev publishes no benchmarks or Elo. The spec index is a spec-derived reference, not measured capability and not the home ladder; use it only as a rough selection aid when no measured score exists. Price is not part of it. Each component is normalized to 0–100, then weighted:',
  'about.indexFine':
    'Context, output, recency and knowledge cutoff are normalized by log or time. Price has its own ladder: cost only, never part of the capability or reference ranking.',
  'about.benchTitle': 'Measured capability (home ladder: Agent Arena)',
  'about.benchCount': '{count} rows',
  'about.benchBody':
    'The home ladder ranks by the LMArena Agent Arena capability index (agent_capability, overall), which measures models on real agentic tasks. The official leaderboard ranks every reasoning effort separately (Max, xHigh, High, …), and this site does the same: one row per configuration, with its median cost per task. The text arena is a separate ladder: it measures blind human preference on open chat, which is useful for conversational and writing quality but not agentic task capability, so it keeps its own tab. DeepSWE, SWE-bench, LiveBench and BFCL still appear in model details as supporting evidence; models without a score are not listed, and missing scores are never filled with zero.',
  'about.benchFine':
    'Scores are public results from each leaderboard, labelled with source and date; different scaffolds, sampling settings and dataset versions are not directly comparable. Correctness comes before completeness: no data means no ranking. The model universe is exactly the current models.dev snapshot; a model that models.dev no longer lists is never re-added, even if a leaderboard still scores it. Rows whose official name has no models.dev counterpart are excluded.',
  'about.valueTitle': 'Value (Arena Agent)',
  'about.valueBody':
    'Value = LMArena Agent Arena overall index ÷ the vendor\'s own blended price, where blended price = (input × 3 + output) ÷ 4, assuming a 3:1 input/output usage mix. Only the vendor\'s current official price counts; third-party resale and deprecated listings are ignored, an official free endpoint shows as Free, and when a vendor lists several SKUs the one matching the canonical model sets the price. A model needs both an arena score and a paid official price to be ranked — free, unpriced or unranked models are left out. The value score is a percentile rank within that pool; ×N is the multiple over the median model.',
  'about.updateTitle': 'Data updates',
  'about.updateBefore':
    'GitHub Pages is static hosting, so data updates run in GitHub Actions: a scheduled or manual sync regenerates ',
  'about.updateBetween': ' and ',
  'about.updateAfter':
    ', validates them, then rebuilds and deploys. If a sync fails, the previous data stays live — no half-finished release.',
  'about.readTitle': 'How to read it',
  'about.read.1.title': 'Agent Arena (home)',
  'about.read.1.body':
    'The home view ranks by the LMArena Agent Arena capability index, one row per reasoning effort. The text arena has its own tab: it is a blind human-preference score for open chat, not an agentic task score.',
  'about.read.2.title': 'Spec reference',
  'about.read.2.body':
    'When there is no measured data, use the spec index as a rough reference; it is not a capability score.',
  'about.read.3.title': 'Value (Arena Agent)',
  'about.read.3.body':
    'Agent Arena index ÷ the vendor\'s official blended price; read this column for budget-sensitive, high-volume workloads. Models without an arena score or an official price are not ranked.',
  'about.read.4.title': 'Price ladder',
  'about.read.4.body':
    'Ranked by blended price, highest first. Kept fully separate from the capability ranking.',
  'about.read.5.title': 'Compare',
  'about.read.5.body':
    'Click + at the end of a row to add up to 4 models; set one as the reference.',
  'about.updated': 'Data updated',
  'about.visit': 'Visit models.dev',
  'about.repoTitle': 'Open source',
  'about.repoBody':
    'The site is open source under the MIT license: ranking logic, data sync scripts and UI all live in one repository. Report data issues or send improvements as an issue or pull request on GitHub:',

  'coverage.partial': 'Partial coverage',
  'coverage.pending': 'Pending sync',
  'coverage.complete': 'Complete',

  'weight.ctx': 'Context window',
  'weight.out': 'Max output',
  'weight.recency': 'Recency',
  'weight.caps': 'Capabilities',
  'weight.knowledge': 'Knowledge cutoff',
  'weight.ecosystem': 'Provider ecosystem',

  'radar.aria': 'Six-axis capability profile radar chart',
  'radar.agent': 'Agent overall',
  'radar.code': 'Agent coding',
  'radar.text': 'Text arena',
  'radar.value': 'Value',
  'radar.price': 'Price',
  'radar.ctx': 'Context',
  'radar.rankCaption': 'Board rank per dimension (position / board size)',
  'radar.rankDimension': 'Dimension',
  'radar.rankCell': 'No. {rank} of {total}',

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

  'metric.agent.tab': 'Agent',
  'metric.agent.title': 'LMArena Agent Arena Index',
  'metric.agent.sub':
    'Ranked by the Agent Arena capability index, one row per reasoning effort (Max / xHigh / High / …), with median cost per task. Switch below to the coding, work or chat domain view. Configurations without a score are not listed and missing values are never filled in.',
  'metric.agent.costExtra': '{cost}/task',
  'metric.agent.view.overall': 'Overall',
  'metric.agent.view.code': 'Coding',
  'metric.agent.view.work': 'Work',
  'metric.agent.view.chat': 'Chat',
  'metric.agent.code.title': 'Coding Index',
  'metric.agent.code.sub':
    'Agent performance on coding tasks, combining Task Completion, Praise vs Complaint, Steerability and Bash Reliability. This is an Agent Arena domain view, not LiveBench Coding and not Code Arena (WebDev).',
  'metric.agent.work.title': 'Work Index',
  'metric.agent.work.sub':
    'Agent performance on knowledge-work tasks using the same four signals; useful for multi-step work, file and tool operations.',
  'metric.agent.chat.title': 'Chat Index',
  'metric.agent.chat.sub':
    'Agent performance on conversational tasks using the same four signals; about multi-turn task work and clarification, not pure chat preference.',
  'agent.viewsAria': 'Agent board view',
  'metric.capability.tab': 'Text arena',
  'metric.capability.title': '{benchmark} · text arena',
  'metric.capability.sub':
    'Blind human preference on open chat (text arena): how much people like a model for conversation, writing and general Q&A. It is not an agentic task score, so it ranks separately from the home Agent Arena ladder. Only scored models are listed; missing values are never filled in.',
  'metric.score.tab': 'Spec (ref)',
  'metric.score.title': 'Spec index (reference)',
  'metric.score.sub':
    'Derived from public specs, not measured capability; reference only. Price is excluded.',
  'metric.deepswe.tab': 'DeepSWE',
  'metric.deepswe.title': 'DeepSWE capability ladder',
  'metric.deepswe.sub':
    'DeepSWE v1.1 long-horizon debugging benchmark; currently a top-10 snapshot, only scored models are shown.',
  'metric.value.tab': 'Value',
  'metric.value.title': 'Value (Arena Agent)',
  'metric.value.sub':
    'Agent Arena overall index ÷ the vendor\'s own blended price, ranked by percentile within that pool; free, unpriced and unranked models are not included.',
  'metric.blend.tab': 'Price',
  'metric.blend.title': 'Price ladder',
  'metric.blend.sub':
    'Ranked by blended price, (input × 3 + output) ÷ 4, highest first. Cost only — it never feeds the capability ranking.',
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
    'Price per 1M input tokens, highest first; a longer bar means more expensive.',
  'metric.priceOut.tab': 'Output price',
  'metric.priceOut.title': 'Output price ladder',
  'metric.priceOut.sub':
    'Price per 1M output tokens, highest first; a longer bar means more expensive.',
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
  'bench.lmarena-agent.description':
    'LMArena Agent Arena capability index (overall) from agent_capability in lmarena-ai/leaderboard-dataset; cost per task comes from cost_per_task_p50 in the agent config. The official leaderboard keeps every reasoning effort as its own row, and this site does too (Max / xHigh / High / Medium / Low); the chat, code and work domain views switch under the Agent board. The public dataset has no time-per-task field, so TIME/TASK is not shown and is never estimated.',
  'bench.agent.cat.chat': 'Chat',
  'bench.agent.cat.code': 'Code',
  'bench.agent.cat.work': 'Work',
  'bench.lmarena-elo.description':
    'Human blind-preference score (Arena score / Bradley–Terry) from the lmarena-ai/leaderboard-dataset. text arena, style control, overall; each reasoning effort is kept as its own row.',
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
