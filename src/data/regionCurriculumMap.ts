import type { NavTab, PlayerState, SkillDimension } from '../types/game';

export type RegionEditionId = 'pep' | 'fltrp' | 'yilin' | 'oxford_sh' | 'bnu' | 'hebei';
export type StudyMode = 'daily' | 'sprint';

export interface DistrictCurriculumSpec {
  id: string;
  name: string;
  primaryEdition: RegionEditionId;
  primaryLabel: string;
  juniorEdition: RegionEditionId;
  juniorLabel: string;
  seniorEdition: RegionEditionId;
  seniorLabel: string;
  examBankId: string;
  examProfileName: string;
  pastExamYearsLabel: string;
  examHighlights: string[];
}

export interface CityRegionSpec {
  id: string;
  name: string;
  province: string;
  districts: DistrictCurriculumSpec[];
}

export interface StudentRegionStudyProfile {
  province?: string;
  cityId: string;
  districtId: string;
  cityName: string;
  districtName: string;
  studyMode: StudyMode;
  sprintDaysLeft: number;
  sprintGoalLabel: string;
  dailyFullRewardClaimedDate?: string;
}

export interface MatchedRegionCurriculum {
  province: string;
  cityName: string;
  districtName: string;
  edition: RegionEditionId;
  editionDisplayName: string;
  stageBand: 'primary' | 'junior' | 'senior';
  examBankId: string;
  pastExamTag: string;
  pastExamYearsLabel: string;
  examProfileName: string;
  examHighlights: string[];
}

export interface DailySkillTaskItem {
  id: 'vocab' | 'grammar' | 'listening' | 'cloze' | 'reading' | 'writing';
  label: string;
  subtitle: string;
  current: number;
  target: number;
  done: boolean;
  targetTab: NavTab;
  actionLabel: string;
}

export interface DailyFullPlanSummary {
  mode: StudyMode;
  modeTitle: string;
  modeDesc: string;
  sprintDaysLeft: number;
  sprintGoalLabel: string;
  sprintCatchupNote?: string;
  items: DailySkillTaskItem[];
  completedCount: number;
  totalCount: number;
  allDone: boolean;
  rewardClaimedToday: boolean;
}

export interface LocalPastExamQuestion {
  id: string;
  examBankId: string;
  regionLabel: string;
  yearSource: string;
  stageBand: 'primary' | 'junior' | 'senior';
  skillTag: '单项选择' | '语法填空' | '完形微题' | '阅读推断' | '词汇运用' | '听说应答';
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  examTip: string;
}

const BJ_EXAM_HIGHLIGHTS = [
  '听说机考 40 分（听后选择/回答/记录/转述+朗读）',
  '情境化单项填空与时态语态辨析',
  '完形填空人物情感主线与语境复现',
  '阅读信息匹配 + 细节推理 + 阅读表达',
  '文段表达（应用文/成长思辨二选一）',
];

const SH_EXAM_HIGHLIGHTS = [
  '上海听说测试 10 分 + 听力理解 25 分',
  '语法选择（情态动词/非谓语/从句/感叹句）',
  '选词填空 + 词性转换 + 句型转换',
  '阅读理解 + 首字母语篇填空 + 回答问题',
  '情境记叙/观点应用写作',
];

const JS_YILIN_HIGHLIGHTS = [
  '江苏人机对话听说考试 30 分',
  '译林高频动词短语辨析与宾语从句',
  '语篇完形填空 + 阅读细节推理',
  '词汇运用（中译英/词形变换/首字母）',
  '任务型阅读（信息还原/阅读表达）+ 书面表达',
];

const GD_GZ_HIGHLIGHTS = [
  '广州英语听说机考 30 分（模仿朗读/信息获取/转述）',
  '语篇语法选择（15 题情境化综合语法）',
  '完形填空 + 多体裁阅读 + 阅读填空（五选五）',
  '语篇填词（首字母）+ 完成句子（固定句型）',
  '书信/图表/建议类应用写作',
];

const GD_SZ_HIGHLIGHTS = [
  '深圳英语听说机考 25 分',
  '沪教深港版高频完形填空（10 题）',
  '三篇阅读理解 + 六选五阅读还原 + 信息匹配',
  '无提示/提示词结合语法填空（10 题）',
  '情境邮件/演讲/观点类书面表达',
];

const GD_PROV_HIGHLIGHTS = [
  '广东省统一中考听说机考 30 分',
  '语法选择 + 完形填空双语篇考查',
  '阅读理解 + 配对阅读（信息匹配）',
  '短文十二选十选词填空',
  '读写综合（回答问题 + 书面表达）',
];

const ZJ_PROV_HIGHLIGHTS = [
  '浙江全省统一中考听力 20 分',
  '多体裁阅读理解 + 任务型阅读',
  '完形填空（15 题语境逻辑）',
  '词汇运用（方框选词 + 拼写）+ 语法填空',
  '思辨/生活类书面表达（80-100词）',
];

const SC_CD_HIGHLIGHTS = [
  '成都 A/B 卷分层命题（总分 150 分）',
  'A 卷：听力 + 选择填空 + 补全对话 + 完形 + 阅读',
  'B 卷：首字母填空 + 完成对话 + 十二选十短文填空',
  'B 卷：六选五阅读还原 + 表格信息归纳',
  '主题书信/观点议论书面表达',
];

const TJ_CITY_HIGHLIGHTS = [
  '天津统一中考听力 20 分',
  '外研版高频单项选择（15 题语法与交际）',
  '完形填空 + 三篇阅读 + 补全对话',
  '完成句子 + 任务型阅读 + 综合首字母填空',
  '要点完整型书面表达',
];

const HE_PROV_HIGHLIGHTS = [
  '河北全省统一中考听力 30 分',
  '冀教版核心词汇句型 + 完形填空',
  '短文填空（15 题词形与虚词综合）',
  '四篇阅读理解 + 阅读表达',
  '补全对话 + 书面表达',
];

const SD_PROV_HIGHLIGHTS = [
  '山东地市听力（听说）30 分',
  '阅读理解 + 阅读还原（七选五/六选五）',
  '完形填空 + 语法填空 / 选词填空',
  '情景运用 / 阅读表达主观题',
  '文化/成长主题书面表达',
];

const HB_WH_HIGHLIGHTS = [
  '武汉独立中考听力 25 分',
  '单项选择（情境交际与动词词义辨析）',
  '完形填空 + 三篇深度阅读理解',
  '词与短语填空 + 阅读理解综合填词',
  '生活与校园主题书面表达',
];

const SN_PROV_HIGHLIGHTS = [
  '陕西全省统一中考听力 30 分',
  '双完形结构（第一节语法完形 + 第二节语篇完形）',
  '阅读理解 + 完成句子 + 选词短文填空',
  '任务型阅读 + 补全对话',
  '应用文/成长类书面表达',
];

const CQ_CITY_HIGHLIGHTS = [
  '重庆 A/B 卷统一中考听力 30 分',
  '语法选择 + 完形填空 + 多篇阅读理解',
  '口语应用 + 任务型阅读（含开放思辨问）',
  '完成句子（句型转换与汉译英）+ 读写结合',
  '话题拓展书面表达',
];

const LN_PROV_HIGHLIGHTS = [
  '辽宁全省统一中考听力 30 分',
  '四篇阅读理解 + 五选四阅读还原',
  '完形填空 + 语篇填空（语法词形）',
  '阅读与表达（含开放性观点回答）',
  '应用/生活类书面表达',
];

const NATIONAL_PROV_HIGHLIGHTS = [
  '省级统一中考听力（或听说机考）20-30 分',
  '情境化完形填空 + 多体裁阅读理解',
  '信息还原（五选五/六选五）与任务型阅读',
  '语篇语法填空 / 选词填空综合考查',
  '贴近课标主题的书面表达',
];

interface DistrictSeed {
  id: string;
  name: string;
  primaryEdition: RegionEditionId;
  primaryLabel: string;
  juniorEdition: RegionEditionId;
  juniorLabel: string;
  seniorEdition: RegionEditionId;
  seniorLabel: string;
  examBankId: string;
  examProfileName: string;
  pastExamYearsLabel: string;
  examHighlights: string[];
}

function makeUniformDistricts(
  cityPrefix: string,
  names: string[],
  base: Omit<DistrictSeed, 'id' | 'name'>
): DistrictCurriculumSpec[] {
  const list: DistrictCurriculumSpec[] = names.map((name, idx) => ({
    id: `${cityPrefix}_d${idx + 1}`,
    name,
    ...base,
  }));
  list.push({
    id: `${cityPrefix}_other`,
    name: '其他区县（自动匹配本市官方教材与省统考真题库）',
    ...base,
  });
  return list;
}

/**
 * Nationwide China City + District Curriculum & Past-Exam Blueprint Registry
 * Covers ALL 31 Mainland China provincial-level regions (4 Municipalities + 22 Provinces + 5 Autonomous Regions).
 */
export const CHINA_CITY_REGIONS: CityRegionSpec[] = [
  // ==================== 1. 北京市 ====================
  {
    id: 'beijing',
    name: '北京市',
    province: '北京市',
    districts: [
      {
        id: 'haidian',
        name: '海淀区',
        primaryEdition: 'pep',
        primaryLabel: '人教版（一年级起点 PEP 新起点）',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语（部分校兼人教版）',
        examBankId: 'bj_haidian',
        examProfileName: '海淀区期末 / 北京中考全真考情',
        pastExamYearsLabel: '北京海淀近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'xicheng',
        name: '西城区',
        primaryEdition: 'bnu',
        primaryLabel: '北京版 / 北师大版小学英语（西城主流）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（部分校用人教版 PEP）',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语（西城主流）',
        examBankId: 'bj_xicheng',
        examProfileName: '西城区期末 / 北京中考全真考情',
        pastExamYearsLabel: '北京西城近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'dongcheng',
        name: '东城区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版 / 北京版小学英语（低年级外研·高年级北京版）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语（东城主流）',
        examBankId: 'bj_city',
        examProfileName: '东城区期末 / 北京中考统一考情',
        pastExamYearsLabel: '北京东城近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'chaoyang',
        name: '朝阳区',
        primaryEdition: 'fltrp',
        primaryLabel: '北京版 / 外研版小学英语（新起始年级启用外研）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（2024新课标）',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语（部分校兼人教版）',
        examBankId: 'bj_city',
        examProfileName: '朝阳区期末 / 北京中考统一考情',
        pastExamYearsLabel: '北京朝阳近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'fengtai',
        name: '丰台区',
        primaryEdition: 'pep',
        primaryLabel: '北京版小学英语（兼容新课标 PEP 体系）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（部分校兼北师大版）',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语',
        examBankId: 'bj_city',
        examProfileName: '丰台区期末 / 北京统一中考考情',
        pastExamYearsLabel: '北京丰台近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'shijingshan',
        name: '石景山区',
        primaryEdition: 'pep',
        primaryLabel: '北京版小学英语（兼容新课标 PEP 体系）',
        juniorEdition: 'bnu',
        juniorLabel: '北师大版初中英语（部分校兼外研）',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语',
        examBankId: 'bj_city',
        examProfileName: '石景山区期末 / 北京统一中考考情',
        pastExamYearsLabel: '北京石景山近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'tongzhou',
        name: '通州区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版 / 北京版小学英语（新起始年级已切外研）',
        juniorEdition: 'bnu',
        juniorLabel: '北师大版初中英语',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'bj_city',
        examProfileName: '通州区期末 / 北京统一中考考情',
        pastExamYearsLabel: '北京通州近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'changping',
        name: '昌平区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版 / 北京版小学英语（1-2年级外研·3-6年级北京版）',
        juniorEdition: 'bnu',
        juniorLabel: '北师大版初中英语',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语',
        examBankId: 'bj_city',
        examProfileName: '昌平区期末 / 北京统一中考考情',
        pastExamYearsLabel: '北京昌平近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'shunyi',
        name: '顺义区',
        primaryEdition: 'pep',
        primaryLabel: '北京版小学英语（兼容新课标 PEP 体系）',
        juniorEdition: 'bnu',
        juniorLabel: '北师大版初中英语',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语',
        examBankId: 'bj_city',
        examProfileName: '顺义区期末 / 北京统一中考考情',
        pastExamYearsLabel: '北京顺义近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'daxing',
        name: '大兴区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版 / 北京版小学英语（新起始年级启用外研）',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语',
        examBankId: 'bj_city',
        examProfileName: '大兴区期末 / 北京统一中考考情',
        pastExamYearsLabel: '北京大兴近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'fangshan',
        name: '房山区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版 / 北京版小学英语',
        juniorEdition: 'bnu',
        juniorLabel: '北师大版初中英语',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'bj_city',
        examProfileName: '房山区期末 / 北京统一中考考情',
        pastExamYearsLabel: '北京房山近3年期末/中考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
      {
        id: 'beijing_other',
        name: '其他区县（门头沟/怀柔/密云/平谷/延庆/经开区）',
        primaryEdition: 'pep',
        primaryLabel: '北京版小学英语（兼容新课标 PEP 体系）',
        juniorEdition: 'bnu',
        juniorLabel: '北师大版初中英语（怀柔等部分校人教）',
        seniorEdition: 'bnu',
        seniorLabel: '北师大版高中英语',
        examBankId: 'bj_city',
        examProfileName: '北京全市统一中考考情',
        pastExamYearsLabel: '北京市近3年中考/区统考真题库',
        examHighlights: BJ_EXAM_HIGHLIGHTS,
      },
    ],
  },

  // ==================== 2. 上海市 ====================
  {
    id: 'shanghai',
    name: '上海市',
    province: '上海市',
    districts: [
      {
        id: 'xuhui',
        name: '徐汇区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语（上海新教材）',
        examBankId: 'sh_city',
        examProfileName: '上海徐汇一模/二模与上海中考考情',
        pastExamYearsLabel: '上海徐汇及全市近3年中考/一模真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
      {
        id: 'pudong',
        name: '浦东新区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语（上海新教材）',
        examBankId: 'sh_city',
        examProfileName: '上海浦东一模/二模与上海中考考情',
        pastExamYearsLabel: '上海浦东及全市近3年中考/一模真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
      {
        id: 'huangpu',
        name: '黄浦区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语',
        examBankId: 'sh_city',
        examProfileName: '上海黄浦一模与上海中考考情',
        pastExamYearsLabel: '上海黄浦及全市近3年中考真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
      {
        id: 'jingan',
        name: '静安区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语',
        examBankId: 'sh_city',
        examProfileName: '上海静安一模与上海中考考情',
        pastExamYearsLabel: '上海静安及全市近3年中考真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
      {
        id: 'yangpu',
        name: '杨浦区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语',
        examBankId: 'sh_city',
        examProfileName: '上海杨浦一模与上海中考考情',
        pastExamYearsLabel: '上海杨浦及全市近3年中考真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
      {
        id: 'minhang',
        name: '闵行区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语',
        examBankId: 'sh_city',
        examProfileName: '上海闵行一模与上海中考考情',
        pastExamYearsLabel: '上海闵行及全市近3年中考真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
      {
        id: 'changning',
        name: '长宁区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语',
        examBankId: 'sh_city',
        examProfileName: '上海长宁一模与上海中考考情',
        pastExamYearsLabel: '上海长宁及全市近3年中考真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
      {
        id: 'shanghai_other',
        name: '其他区县（虹口/普陀/宝山/嘉定/松江/青浦等）',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津上海版 / 上教新课标小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津上海版（五四制 6-9 年级）',
        seniorEdition: 'oxford_sh',
        seniorLabel: '上教版 / 上外版高中英语',
        examBankId: 'sh_city',
        examProfileName: '上海全市统一中考与一二模考情',
        pastExamYearsLabel: '上海市近3年中考全真真题库',
        examHighlights: SH_EXAM_HIGHLIGHTS,
      },
    ],
  },

  // ==================== 3. 天津市 ====================
  {
    id: 'tianjin',
    name: '天津市',
    province: '天津市',
    districts: [
      {
        id: 'heping_tj',
        name: '和平区',
        primaryEdition: 'pep',
        primaryLabel: '人教精通版小学英语（三年级起点）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（新教材）',
        examBankId: 'tj_city',
        examProfileName: '天津和平期末 / 天津统一中考考情',
        pastExamYearsLabel: '天津市近3年中考/和平区期末真题库',
        examHighlights: TJ_CITY_HIGHLIGHTS,
      },
      {
        id: 'hexi_tj',
        name: '河西区',
        primaryEdition: 'pep',
        primaryLabel: '人教精通版小学英语（三年级起点）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（新教材）',
        examBankId: 'tj_city',
        examProfileName: '天津河西期末 / 天津统一中考考情',
        pastExamYearsLabel: '天津市近3年中考/河西区期末真题库',
        examHighlights: TJ_CITY_HIGHLIGHTS,
      },
      {
        id: 'nankai_tj',
        name: '南开区',
        primaryEdition: 'pep',
        primaryLabel: '人教精通版小学英语（三年级起点）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（新教材）',
        examBankId: 'tj_city',
        examProfileName: '天津南开期末 / 天津统一中考考情',
        pastExamYearsLabel: '天津市近3年中考/南开区期末真题库',
        examHighlights: TJ_CITY_HIGHLIGHTS,
      },
      {
        id: 'binhai_tj',
        name: '滨海新区',
        primaryEdition: 'pep',
        primaryLabel: '人教精通版小学英语',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'tj_city',
        examProfileName: '天津滨海 / 天津统一中考考情',
        pastExamYearsLabel: '天津市近3年中考真题库',
        examHighlights: TJ_CITY_HIGHLIGHTS,
      },
      {
        id: 'tianjin_other',
        name: '其他区县（河东/河北/红桥/西青/武清等）',
        primaryEdition: 'pep',
        primaryLabel: '人教精通版小学英语',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'tj_city',
        examProfileName: '天津全市统一中考考情',
        pastExamYearsLabel: '天津市近3年中考真题库',
        examHighlights: TJ_CITY_HIGHLIGHTS,
      },
    ],
  },

  // ==================== 4. 重庆市 ====================
  {
    id: 'chongqing',
    name: '重庆市',
    province: '重庆市',
    districts: [
      {
        id: 'yuzhong',
        name: '渝中区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP（部分校兼重大版小学英语）',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语（必修+选择性必修）',
        examBankId: 'cq_city',
        examProfileName: '重庆渝中 / 重庆中考 A/B 卷考情',
        pastExamYearsLabel: '重庆市近3年中考 A/B 卷真题库',
        examHighlights: CQ_CITY_HIGHLIGHTS,
      },
      {
        id: 'jiangbei_cq',
        name: '江北区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'cq_city',
        examProfileName: '重庆江北 / 重庆中考 A/B 卷考情',
        pastExamYearsLabel: '重庆市近3年中考 A/B 卷真题库',
        examHighlights: CQ_CITY_HIGHLIGHTS,
      },
      {
        id: 'shapingba',
        name: '沙坪坝区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'cq_city',
        examProfileName: '重庆沙坪坝 / 重庆中考 A/B 卷考情',
        pastExamYearsLabel: '重庆市近3年中考 A/B 卷真题库',
        examHighlights: CQ_CITY_HIGHLIGHTS,
      },
      {
        id: 'yubei',
        name: '渝北区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'cq_city',
        examProfileName: '重庆渝北 / 重庆中考 A/B 卷考情',
        pastExamYearsLabel: '重庆市近3年中考 A/B 卷真题库',
        examHighlights: CQ_CITY_HIGHLIGHTS,
      },
      {
        id: 'chongqing_other',
        name: '其他区县（南岸/九龙坡/两江新区/万州等）',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'cq_city',
        examProfileName: '重庆全市统一中考考情',
        pastExamYearsLabel: '重庆市近3年中考真题库',
        examHighlights: CQ_CITY_HIGHLIGHTS,
      },
    ],
  },

  // ==================== 5. 江苏省 ====================
  {
    id: 'nanjing',
    name: '南京市',
    province: '江苏省',
    districts: [
      {
        id: 'gulou_nj',
        name: '鼓楼区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语（三年级起点）',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语（新教材）',
        examBankId: 'js_city',
        examProfileName: '南京鼓楼期末 / 南京中考译林考情',
        pastExamYearsLabel: '江苏南京近3年中考/鼓楼期末真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'xuanwu_nj',
        name: '玄武区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '南京玄武期末 / 南京中考译林考情',
        pastExamYearsLabel: '江苏南京近3年中考/玄武期末真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'jianye_nj',
        name: '建邺区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '南京建邺期末 / 南京中考译林考情',
        pastExamYearsLabel: '江苏南京近3年中考真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'qinhuai_nj',
        name: '秦淮区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '南京秦淮期末 / 南京中考译林考情',
        pastExamYearsLabel: '江苏南京近3年中考真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'nanjing_other',
        name: '其他区县（栖霞/雨花台/江宁/浦口等）',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '南京全市中考译林考情',
        pastExamYearsLabel: '江苏南京近3年中考真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'suzhou',
    name: '苏州市',
    province: '江苏省',
    districts: [
      {
        id: 'gusu_sz',
        name: '姑苏区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '苏州姑苏 / 苏州中考译林考情',
        pastExamYearsLabel: '江苏苏州近3年中考译林真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'sip_sz',
        name: '工业园区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '苏州园区期末 / 苏州中考译林考情',
        pastExamYearsLabel: '江苏苏州近3年中考/园区真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'snd_sz',
        name: '高新区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '苏州高新区 / 苏州中考译林考情',
        pastExamYearsLabel: '江苏苏州近3年中考译林真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'suzhou_other',
        name: '其他区县（吴中/相城/吴江/昆山/常熟等）',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '苏州全市中考译林考情',
        pastExamYearsLabel: '江苏苏州近3年中考真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'wuxi',
    name: '无锡市',
    province: '江苏省',
    districts: [
      {
        id: 'liangxi_wx',
        name: '梁溪区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '无锡梁溪 / 无锡中考译林考情',
        pastExamYearsLabel: '江苏无锡近3年中考译林真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'binhu_wx',
        name: '滨湖区',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '无锡滨湖 / 无锡中考译林考情',
        pastExamYearsLabel: '江苏无锡近3年中考译林真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
      {
        id: 'wuxi_other',
        name: '其他区县（新吴/锡山/惠山/江阴/宜兴）',
        primaryEdition: 'yilin',
        primaryLabel: '译林版牛津小学英语',
        juniorEdition: 'yilin',
        juniorLabel: '译林版牛津初中英语（2024新课标）',
        seniorEdition: 'yilin',
        seniorLabel: '译林版高中英语',
        examBankId: 'js_city',
        examProfileName: '无锡全市中考译林考情',
        pastExamYearsLabel: '江苏无锡近3年中考真题库',
        examHighlights: JS_YILIN_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'jiangsu_other',
    name: '江苏省其他地市（常州/南通/徐州/扬州等）',
    province: '江苏省',
    districts: makeUniformDistricts('js_oth', ['市直/主城区'], {
      primaryEdition: 'yilin',
      primaryLabel: '译林版牛津小学英语',
      juniorEdition: 'yilin',
      juniorLabel: '译林版牛津初中英语（2024新课标）',
      seniorEdition: 'yilin',
      seniorLabel: '译林版高中英语',
      examBankId: 'js_city',
      examProfileName: '江苏各地市中考译林考情',
      pastExamYearsLabel: '江苏各地市近3年中考译林真题库',
      examHighlights: JS_YILIN_HIGHLIGHTS,
    }),
  },

  // ==================== 6. 广东省 ====================
  {
    id: 'guangzhou',
    name: '广州市',
    province: '广东省',
    districts: [
      {
        id: 'yuexiu',
        name: '越秀区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '广州教科版小学英语（兼容沪教牛津词汇体系）',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津广州版初中英语（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语（广州统一选用）',
        examBankId: 'gd_gz',
        examProfileName: '广州越秀 / 广州独立中考考情',
        pastExamYearsLabel: '广东广州近3年中考/越秀期末真题库',
        examHighlights: GD_GZ_HIGHLIGHTS,
      },
      {
        id: 'tianhe',
        name: '天河区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '广州教科版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津广州版初中英语（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'gd_gz',
        examProfileName: '广州天河 / 广州独立中考考情',
        pastExamYearsLabel: '广东广州近3年中考/天河期末真题库',
        examHighlights: GD_GZ_HIGHLIGHTS,
      },
      {
        id: 'haizhu',
        name: '海珠区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '广州教科版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津广州版初中英语（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'gd_gz',
        examProfileName: '广州海珠 / 广州独立中考考情',
        pastExamYearsLabel: '广东广州近3年中考真题库',
        examHighlights: GD_GZ_HIGHLIGHTS,
      },
      {
        id: 'panyu',
        name: '番禺区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '广州教科版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津广州版初中英语（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'gd_gz',
        examProfileName: '广州番禺 / 广州独立中考考情',
        pastExamYearsLabel: '广东广州近3年中考真题库',
        examHighlights: GD_GZ_HIGHLIGHTS,
      },
      {
        id: 'guangzhou_other',
        name: '其他区县（荔湾/黄埔/白云/花都/南沙等）',
        primaryEdition: 'oxford_sh',
        primaryLabel: '广州教科版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津广州版初中英语（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'gd_gz',
        examProfileName: '广州全市独立中考考情',
        pastExamYearsLabel: '广东广州近3年中考真题库',
        examHighlights: GD_GZ_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'shenzhen',
    name: '深圳市',
    province: '广东省',
    districts: [
      {
        id: 'futian',
        name: '福田区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津深港版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津深港版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（深圳统一选用）',
        examBankId: 'gd_sz',
        examProfileName: '深圳福田 / 深圳独立中考考情',
        pastExamYearsLabel: '广东深圳近3年中考/福田期末真题库',
        examHighlights: GD_SZ_HIGHLIGHTS,
      },
      {
        id: 'nanshan',
        name: '南山区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津深港版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津深港版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（深圳统一选用）',
        examBankId: 'gd_sz',
        examProfileName: '深圳南山 / 深圳独立中考考情',
        pastExamYearsLabel: '广东深圳近3年中考/南山期末真题库',
        examHighlights: GD_SZ_HIGHLIGHTS,
      },
      {
        id: 'luohu',
        name: '罗湖区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津深港版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津深港版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'gd_sz',
        examProfileName: '深圳罗湖 / 深圳独立中考考情',
        pastExamYearsLabel: '广东深圳近3年中考真题库',
        examHighlights: GD_SZ_HIGHLIGHTS,
      },
      {
        id: 'baoan',
        name: '宝安区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津深港版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津深港版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'gd_sz',
        examProfileName: '深圳宝安 / 深圳独立中考考情',
        pastExamYearsLabel: '广东深圳近3年中考真题库',
        examHighlights: GD_SZ_HIGHLIGHTS,
      },
      {
        id: 'shenzhen_other',
        name: '其他区县（龙华/龙岗/光明/坪山/盐田等）',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津深港版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津深港版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'gd_sz',
        examProfileName: '深圳全市独立中考考情',
        pastExamYearsLabel: '广东深圳近3年中考真题库',
        examHighlights: GD_SZ_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'guangdong_other',
    name: '广东省其他地市（佛山/东莞/珠海/中山等）',
    province: '广东省',
    districts: makeUniformDistricts('gd_oth', ['佛山禅城/南海', '东莞主城区', '珠海香洲'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP / 粤人版开心学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（佛山等部分区用外研版）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'gd_gz',
      examProfileName: '广东省统一中考考情',
      pastExamYearsLabel: '广东省统考近3年中考真题库',
      examHighlights: GD_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 7. 浙江省 ====================
  {
    id: 'hangzhou',
    name: '杭州市',
    province: '浙江省',
    districts: [
      {
        id: 'xihu_hz',
        name: '西湖区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语（2024新课标）',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语（浙江首考/高考）',
        examBankId: 'zj_prov',
        examProfileName: '杭州西湖 / 浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考及杭州近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
      {
        id: 'shangcheng_hz',
        name: '上城区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'zj_prov',
        examProfileName: '杭州上城 / 浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考及杭州近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
      {
        id: 'binjiang_hz',
        name: '滨江区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'zj_prov',
        examProfileName: '杭州滨江 / 浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考及杭州近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
      {
        id: 'yuhang_hz',
        name: '余杭区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'zj_prov',
        examProfileName: '杭州余杭 / 浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考及杭州近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
      {
        id: 'hangzhou_other',
        name: '其他区县（拱墅/萧山/钱塘/临平等）',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'zj_prov',
        examProfileName: '浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'ningbo',
    name: '宁波市',
    province: '浙江省',
    districts: [
      {
        id: 'haishu_nb',
        name: '海曙区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'zj_prov',
        examProfileName: '宁波海曙 / 浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考及宁波近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
      {
        id: 'yinzhou_nb',
        name: '鄞州区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'zj_prov',
        examProfileName: '宁波鄞州 / 浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考及宁波近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
      {
        id: 'ningbo_other',
        name: '其他区县（江北/北仑/镇海/慈溪/余姚等）',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'zj_prov',
        examProfileName: '浙江全省统一中考考情',
        pastExamYearsLabel: '浙江统一中考近3年真题库',
        examHighlights: ZJ_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'zhejiang_other',
    name: '浙江省其他地市（温州/嘉兴/绍兴/金华等）',
    province: '浙江省',
    districts: makeUniformDistricts('zj_oth', ['温州鹿城/主城区', '嘉兴/绍兴/金华主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（温州/嘉兴部分区兼外研）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'zj_prov',
      examProfileName: '浙江全省统一中考考情',
      pastExamYearsLabel: '浙江统一中考近3年真题库',
      examHighlights: ZJ_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 8. 河北省 ====================
  {
    id: 'shijiazhuang',
    name: '石家庄市',
    province: '河北省',
    districts: [
      {
        id: 'changan_sjz',
        name: '长安区',
        primaryEdition: 'hebei',
        primaryLabel: '冀教版小学英语（三年级起点）',
        juniorEdition: 'hebei',
        juniorLabel: '冀教版初中英语（2024新课标）',
        seniorEdition: 'hebei',
        seniorLabel: '冀教版 / 人教版高中英语',
        examBankId: 'he_prov',
        examProfileName: '石家庄长安 / 河北省统一中考考情',
        pastExamYearsLabel: '河北冀教近3年统一中考真题库',
        examHighlights: HE_PROV_HIGHLIGHTS,
      },
      {
        id: 'yuhua_sjz',
        name: '裕华区',
        primaryEdition: 'hebei',
        primaryLabel: '冀教版小学英语',
        juniorEdition: 'hebei',
        juniorLabel: '冀教版初中英语（2024新课标）',
        seniorEdition: 'hebei',
        seniorLabel: '冀教版 / 人教版高中英语',
        examBankId: 'he_prov',
        examProfileName: '石家庄裕华 / 河北省统一中考考情',
        pastExamYearsLabel: '河北冀教近3年统一中考真题库',
        examHighlights: HE_PROV_HIGHLIGHTS,
      },
      {
        id: 'qiaoxi_sjz',
        name: '桥西区',
        primaryEdition: 'hebei',
        primaryLabel: '冀教版小学英语',
        juniorEdition: 'hebei',
        juniorLabel: '冀教版初中英语（2024新课标）',
        seniorEdition: 'hebei',
        seniorLabel: '冀教版 / 人教版高中英语',
        examBankId: 'he_prov',
        examProfileName: '石家庄桥西 / 河北省统一中考考情',
        pastExamYearsLabel: '河北冀教近3年统一中考真题库',
        examHighlights: HE_PROV_HIGHLIGHTS,
      },
      {
        id: 'shijiazhuang_other',
        name: '其他区县（新华/高新/鹿泉/正定等）',
        primaryEdition: 'hebei',
        primaryLabel: '冀教版小学英语',
        juniorEdition: 'hebei',
        juniorLabel: '冀教版初中英语（2024新课标）',
        seniorEdition: 'hebei',
        seniorLabel: '冀教版 / 人教版高中英语',
        examBankId: 'he_prov',
        examProfileName: '河北省统一中考考情',
        pastExamYearsLabel: '河北冀教近3年统一中考真题库',
        examHighlights: HE_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'baoding',
    name: '保定市',
    province: '河北省',
    districts: [
      {
        id: 'jingxiu_bd',
        name: '竞秀区',
        primaryEdition: 'hebei',
        primaryLabel: '冀教版小学英语',
        juniorEdition: 'hebei',
        juniorLabel: '冀教版初中英语（2024新课标）',
        seniorEdition: 'hebei',
        seniorLabel: '冀教版 / 人教版高中英语',
        examBankId: 'he_prov',
        examProfileName: '保定竞秀 / 河北省统一中考考情',
        pastExamYearsLabel: '河北冀教近3年统一中考真题库',
        examHighlights: HE_PROV_HIGHLIGHTS,
      },
      {
        id: 'lianchi_bd',
        name: '莲池区',
        primaryEdition: 'hebei',
        primaryLabel: '冀教版小学英语',
        juniorEdition: 'hebei',
        juniorLabel: '冀教版初中英语（2024新课标）',
        seniorEdition: 'hebei',
        seniorLabel: '冀教版 / 人教版高中英语',
        examBankId: 'he_prov',
        examProfileName: '保定莲池 / 河北省统一中考考情',
        pastExamYearsLabel: '河北冀教近3年统一中考真题库',
        examHighlights: HE_PROV_HIGHLIGHTS,
      },
      {
        id: 'baoding_other',
        name: '其他区县（高新区/涿州/定州/雄安等）',
        primaryEdition: 'hebei',
        primaryLabel: '冀教版小学英语',
        juniorEdition: 'hebei',
        juniorLabel: '冀教版初中英语（2024新课标）',
        seniorEdition: 'hebei',
        seniorLabel: '冀教版 / 人教版高中英语',
        examBankId: 'he_prov',
        examProfileName: '河北省统一中考考情',
        pastExamYearsLabel: '河北冀教近3年统一中考真题库',
        examHighlights: HE_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'hebei_other',
    name: '河北省其他地市（唐山/廊坊/邯郸/秦皇岛等）',
    province: '河北省',
    districts: makeUniformDistricts('he_oth', ['唐山/廊坊/邯郸主城区'], {
      primaryEdition: 'hebei',
      primaryLabel: '冀教版小学英语（廊坊部分校兼人教）',
      juniorEdition: 'hebei',
      juniorLabel: '冀教版初中英语（2024新课标）',
      seniorEdition: 'hebei',
      seniorLabel: '冀教版 / 人教版高中英语',
      examBankId: 'he_prov',
      examProfileName: '河北省统一中考考情',
      pastExamYearsLabel: '河北冀教近3年统一中考真题库',
      examHighlights: HE_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 9. 山东省 ====================
  {
    id: 'jinan',
    name: '济南市',
    province: '山东省',
    districts: [
      {
        id: 'lixia_jn',
        name: '历下区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（山东主流）',
        examBankId: 'sd_prov',
        examProfileName: '济南历下 / 济南中考考情',
        pastExamYearsLabel: '山东济南近3年中考真题库',
        examHighlights: SD_PROV_HIGHLIGHTS,
      },
      {
        id: 'shizhong_jn',
        name: '市中区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（山东主流）',
        examBankId: 'sd_prov',
        examProfileName: '济南市中 / 济南中考考情',
        pastExamYearsLabel: '山东济南近3年中考真题库',
        examHighlights: SD_PROV_HIGHLIGHTS,
      },
      {
        id: 'jinan_other',
        name: '其他区县（历城/高新/槐荫/天桥/章丘等）',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP 小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'sd_prov',
        examProfileName: '济南全市中考考情',
        pastExamYearsLabel: '山东济南近3年中考真题库',
        examHighlights: SD_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'qingdao',
    name: '青岛市',
    province: '山东省',
    districts: [
      {
        id: 'shinan_qd',
        name: '市南区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准小学英语（三年级起点）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准初中英语（部分区兼人教）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（山东统一主流）',
        examBankId: 'sd_prov',
        examProfileName: '青岛市南 / 青岛中考考情',
        pastExamYearsLabel: '山东青岛近3年中考真题库',
        examHighlights: SD_PROV_HIGHLIGHTS,
      },
      {
        id: 'laoshan_qd',
        name: '崂山区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准小学英语',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准初中英语',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'sd_prov',
        examProfileName: '青岛崂山 / 青岛中考考情',
        pastExamYearsLabel: '山东青岛近3年中考真题库',
        examHighlights: SD_PROV_HIGHLIGHTS,
      },
      {
        id: 'qingdao_other',
        name: '其他区县（市北/李沧/西海岸新区/城阳等）',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准小学英语',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准初中英语',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'sd_prov',
        examProfileName: '青岛全市中考考情',
        pastExamYearsLabel: '山东青岛近3年中考真题库',
        examHighlights: SD_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'shandong_other',
    name: '山东省其他地市（烟台/潍坊/淄博/临沂等）',
    province: '山东省',
    districts: makeUniformDistricts('sd_oth', ['烟台/潍坊/淄博/临沂主城区'], {
      primaryEdition: 'fltrp',
      primaryLabel: '外研版 / 鲁科五四制小学英语',
      juniorEdition: 'fltrp',
      juniorLabel: '外研版 / 鲁教五四制初中英语',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语',
      examBankId: 'sd_prov',
      examProfileName: '山东各地市中考与新高考 I 卷考情',
      pastExamYearsLabel: '山东各地市近3年中考真题库',
      examHighlights: SD_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 10. 四川省 ====================
  {
    id: 'chengdu',
    name: '成都市',
    province: '四川省',
    districts: [
      {
        id: 'wuhou_cd',
        name: '武侯区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准 / 人教新起点小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（成都统一初中教材）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（成都主流）',
        examBankId: 'sc_cd',
        examProfileName: '成都武侯 / 成都中考 A/B 卷考情',
        pastExamYearsLabel: '四川成都近3年中考 A/B 卷真题库',
        examHighlights: SC_CD_HIGHLIGHTS,
      },
      {
        id: 'jinjiang_cd',
        name: '锦江区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准 / 人教新起点小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'sc_cd',
        examProfileName: '成都锦江 / 成都中考 A/B 卷考情',
        pastExamYearsLabel: '四川成都近3年中考 A/B 卷真题库',
        examHighlights: SC_CD_HIGHLIGHTS,
      },
      {
        id: 'qingyang_cd',
        name: '青羊区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准 / 人教新起点小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'sc_cd',
        examProfileName: '成都青羊 / 成都中考 A/B 卷考情',
        pastExamYearsLabel: '四川成都近3年中考 A/B 卷真题库',
        examHighlights: SC_CD_HIGHLIGHTS,
      },
      {
        id: 'gaoxin_cd',
        name: '高新区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准 / 人教新起点小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'sc_cd',
        examProfileName: '成都高新 / 成都中考 A/B 卷考情',
        pastExamYearsLabel: '四川成都近3年中考 A/B 卷真题库',
        examHighlights: SC_CD_HIGHLIGHTS,
      },
      {
        id: 'chengdu_other',
        name: '其他区县（成华/金牛/天府新区/双流等）',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准 / 人教新起点小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'sc_cd',
        examProfileName: '成都全市中考 A/B 卷考情',
        pastExamYearsLabel: '四川成都近3年中考真题库',
        examHighlights: SC_CD_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'sichuan_other',
    name: '四川省其他地市（绵阳/德阳/南充/宜宾等）',
    province: '四川省',
    districts: makeUniformDistricts('sc_oth', ['绵阳/德阳/南充主城区'], {
      primaryEdition: 'fltrp',
      primaryLabel: '外研版 / 人教版小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（部分市兼外研）',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语',
      examBankId: 'sc_cd',
      examProfileName: '四川省地市中考考情',
      pastExamYearsLabel: '四川绵阳/各地市近3年中考真题库',
      examHighlights: SC_CD_HIGHLIGHTS,
    }),
  },

  // ==================== 11. 湖北省 ====================
  {
    id: 'wuhan',
    name: '武汉市',
    province: '湖北省',
    districts: [
      {
        id: 'wuchang_wh',
        name: '武昌区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研社剑桥小学英语 Join In',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'hb_wh',
        examProfileName: '武汉武昌 / 武汉单独中考考情',
        pastExamYearsLabel: '湖北武汉近3年单独命题中考真题库',
        examHighlights: HB_WH_HIGHLIGHTS,
      },
      {
        id: 'jiangan_wh',
        name: '江岸区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研社剑桥小学英语 Join In',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'hb_wh',
        examProfileName: '武汉江岸 / 武汉单独中考考情',
        pastExamYearsLabel: '湖北武汉近3年单独命题中考真题库',
        examHighlights: HB_WH_HIGHLIGHTS,
      },
      {
        id: 'hongshan_wh',
        name: '洪山区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研社剑桥小学英语 Join In',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'hb_wh',
        examProfileName: '武汉洪山 / 武汉单独中考考情',
        pastExamYearsLabel: '湖北武汉近3年单独命题中考真题库',
        examHighlights: HB_WH_HIGHLIGHTS,
      },
      {
        id: 'wuhan_other',
        name: '其他区县（江汉/硚口/汉阳/东湖高新等）',
        primaryEdition: 'fltrp',
        primaryLabel: '外研社剑桥小学英语 Join In',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版高中英语',
        examBankId: 'hb_wh',
        examProfileName: '武汉全市单独中考考情',
        pastExamYearsLabel: '湖北武汉近3年中考真题库',
        examHighlights: HB_WH_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'hubei_other',
    name: '湖北省其他地市（襄阳/宜昌/荆州/黄冈等）',
    province: '湖北省',
    districts: makeUniformDistricts('hb_oth', ['襄阳/宜昌/黄冈主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'hb_wh',
      examProfileName: '湖北省全省统一中考考情',
      pastExamYearsLabel: '湖北统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 12. 陕西省 ====================
  {
    id: 'xian',
    name: '西安市',
    province: '陕西省',
    districts: [
      {
        id: 'yanta_xa',
        name: '雁塔区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP / 陕旅版小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版 / 北师大版高中英语',
        examBankId: 'sn_prov',
        examProfileName: '西安雁塔 / 陕西全省统一中考考情',
        pastExamYearsLabel: '陕西省统一中考及西安近3年真题库',
        examHighlights: SN_PROV_HIGHLIGHTS,
      },
      {
        id: 'beilin_xa',
        name: '碑林区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP / 陕旅版小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版 / 北师大版高中英语',
        examBankId: 'sn_prov',
        examProfileName: '西安碑林 / 陕西全省统一中考考情',
        pastExamYearsLabel: '陕西省统一中考及西安近3年真题库',
        examHighlights: SN_PROV_HIGHLIGHTS,
      },
      {
        id: 'gaoxin_xa',
        name: '高新区',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP / 陕旅版小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版 / 北师大版高中英语',
        examBankId: 'sn_prov',
        examProfileName: '西安高新 / 陕西全省统一中考考情',
        pastExamYearsLabel: '陕西省统一中考及西安近3年真题库',
        examHighlights: SN_PROV_HIGHLIGHTS,
      },
      {
        id: 'xian_other',
        name: '其他区县（未央/曲江/莲湖/长安等）',
        primaryEdition: 'pep',
        primaryLabel: '人教版 PEP / 陕旅版小学英语',
        juniorEdition: 'pep',
        juniorLabel: '人教版新版 PEP（2024新课标）',
        seniorEdition: 'pep',
        seniorLabel: '人教版 / 北师大版高中英语',
        examBankId: 'sn_prov',
        examProfileName: '陕西全省统一中考考情',
        pastExamYearsLabel: '陕西省统一中考近3年真题库',
        examHighlights: SN_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'shaanxi_other',
    name: '陕西省其他地市（咸阳/宝鸡/渭南/延安等）',
    province: '陕西省',
    districts: makeUniformDistricts('sn_oth', ['咸阳/宝鸡/渭南主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '陕旅版 / 人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版 / 北师大版高中英语',
      examBankId: 'sn_prov',
      examProfileName: '陕西全省统一中考考情',
      pastExamYearsLabel: '陕西省统一中考近3年真题库',
      examHighlights: SN_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 13. 辽宁省 ====================
  {
    id: 'shenyang',
    name: '沈阳市',
    province: '辽宁省',
    districts: [
      {
        id: 'heping_sy',
        name: '和平区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语（辽宁主流）',
        examBankId: 'ln_prov',
        examProfileName: '沈阳和平 / 辽宁全省统一中考考情',
        pastExamYearsLabel: '辽宁统一中考及沈阳近3年真题库',
        examHighlights: LN_PROV_HIGHLIGHTS,
      },
      {
        id: 'shenhe_sy',
        name: '沈河区',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'ln_prov',
        examProfileName: '沈阳沈河 / 辽宁全省统一中考考情',
        pastExamYearsLabel: '辽宁统一中考及沈阳近3年真题库',
        examHighlights: LN_PROV_HIGHLIGHTS,
      },
      {
        id: 'shenyang_other',
        name: '其他区县（皇姑/浑南/大东/铁西等）',
        primaryEdition: 'oxford_sh',
        primaryLabel: '沪教牛津版小学英语',
        juniorEdition: 'oxford_sh',
        juniorLabel: '沪教牛津版初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'ln_prov',
        examProfileName: '辽宁全省统一中考考情',
        pastExamYearsLabel: '辽宁统一中考近3年真题库',
        examHighlights: LN_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'dalian',
    name: '大连市',
    province: '辽宁省',
    districts: [
      {
        id: 'zhongshan_dl',
        name: '中山区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准小学英语（一年级起点）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'ln_prov',
        examProfileName: '大连中山 / 辽宁全省统一中考考情',
        pastExamYearsLabel: '辽宁统一中考及大连近3年真题库',
        examHighlights: LN_PROV_HIGHLIGHTS,
      },
      {
        id: 'xigang_dl',
        name: '西岗区',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准小学英语（一年级起点）',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准初中英语（2024新课标）',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'ln_prov',
        examProfileName: '大连西岗 / 辽宁全省统一中考考情',
        pastExamYearsLabel: '辽宁统一中考及大连近3年真题库',
        examHighlights: LN_PROV_HIGHLIGHTS,
      },
      {
        id: 'dalian_other',
        name: '其他区县（沙河口/甘井子/高新园区等）',
        primaryEdition: 'fltrp',
        primaryLabel: '外研版新标准小学英语',
        juniorEdition: 'fltrp',
        juniorLabel: '外研版新标准初中英语',
        seniorEdition: 'fltrp',
        seniorLabel: '外研版高中英语',
        examBankId: 'ln_prov',
        examProfileName: '辽宁全省统一中考考情',
        pastExamYearsLabel: '辽宁统一中考近3年真题库',
        examHighlights: LN_PROV_HIGHLIGHTS,
      },
    ],
  },
  {
    id: 'liaoning_other',
    name: '辽宁省其他地市（鞍山/抚顺/锦州/丹东等）',
    province: '辽宁省',
    districts: makeUniformDistricts('ln_oth', ['鞍山/锦州/丹东主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP / 外研版小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版 / 外研版初中英语',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语',
      examBankId: 'ln_prov',
      examProfileName: '辽宁全省统一中考考情',
      pastExamYearsLabel: '辽宁统一中考近3年真题库',
      examHighlights: LN_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 14. 河南省 ====================
  {
    id: 'zhengzhou',
    name: '郑州市',
    province: '河南省',
    districts: makeUniformDistricts('zz', ['金水区', '中原区', '郑东新区', '二七区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP / 科普版小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（部分地市兼仁爱版）',
      seniorEdition: 'pep',
      seniorLabel: '人教版 / 北师大版高中英语',
      examBankId: 'national_prov',
      examProfileName: '郑州及河南全省统一中考考情',
      pastExamYearsLabel: '河南省统一中考近3年真题库',
      examHighlights: [
        '河南全省统一中考听力 20 分',
        '四篇阅读理解（含五选五信息还原）',
        '完形填空（15 题）+ 语篇填空两节（选词+盲填）',
        '补全对话 + 话题书面表达',
      ],
    }),
  },
  {
    id: 'henan_other',
    name: '河南省其他地市（洛阳/开封/新乡/南阳等）',
    province: '河南省',
    districts: makeUniformDistricts('ha_oth', ['洛阳/新乡/南阳主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '科普版 / 人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '仁爱版 / 人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版 / 北师大版高中英语',
      examBankId: 'national_prov',
      examProfileName: '河南全省统一中考考情',
      pastExamYearsLabel: '河南省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 15. 湖南省 ====================
  {
    id: 'changsha',
    name: '长沙市',
    province: '湖南省',
    districts: makeUniformDistricts('cs', ['岳麓区', '芙蓉区', '天心区', '雨花区'], {
      primaryEdition: 'pep',
      primaryLabel: '湘少版小学英语（兼容 PEP 课标词汇）',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'yilin',
      seniorLabel: '译林版高中英语（湖南全省主流）',
      examBankId: 'national_prov',
      examProfileName: '长沙及湖南全省统一中考考情',
      pastExamYearsLabel: '湖南省统一中考及长沙近3年真题库',
      examHighlights: [
        '湖南全省统一中考听力 20 分',
        '三篇阅读理解 + 五选四语篇还原',
        '完形填空 + 语篇语法填空（10 题）',
        '任务型阅读（回答问题+英汉互译）+ 书面表达',
      ],
    }),
  },
  {
    id: 'hunan_other',
    name: '湖南省其他地市（株洲/湘潭/衡阳/岳阳等）',
    province: '湖南省',
    districts: makeUniformDistricts('hn_oth', ['株洲/湘潭/衡阳主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '湘少版小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'yilin',
      seniorLabel: '译林版高中英语',
      examBankId: 'national_prov',
      examProfileName: '湖南全省统一中考考情',
      pastExamYearsLabel: '湖南省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 16. 安徽省 ====================
  {
    id: 'hefei',
    name: '合肥市',
    province: '安徽省',
    districts: makeUniformDistricts('hf', ['蜀山区', '包河区', '庐阳区', '高新区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'fltrp',
      juniorLabel: '外研版新标准（部分区兼人教版）',
      seniorEdition: 'bnu',
      seniorLabel: '北师大版 / 人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '合肥及安徽全省统一中考考情',
      pastExamYearsLabel: '安徽省统一中考近3年真题库',
      examHighlights: [
        '安徽全省统一中考听力 20 分',
        '单项填空（10 题）+ 双篇完形填空（20 题）',
        '补全对话 + 五篇阅读理解（含任务型阅读）',
        '首字母单词拼写 + 书面表达',
      ],
    }),
  },
  {
    id: 'anhui_other',
    name: '安徽省其他地市（芜湖/蚌埠/马鞍山/安庆等）',
    province: '安徽省',
    districts: makeUniformDistricts('ah_oth', ['芜湖/蚌埠/安庆主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版 / 外研版初中英语',
      seniorEdition: 'pep',
      seniorLabel: '人教版 / 北师大版高中英语',
      examBankId: 'national_prov',
      examProfileName: '安徽全省统一中考考情',
      pastExamYearsLabel: '安徽省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 17. 福建省 ====================
  {
    id: 'fuzhou',
    name: '福州市',
    province: '福建省',
    districts: makeUniformDistricts('fz', ['鼓楼区', '台江区', '仓山区', '晋安区'], {
      primaryEdition: 'pep',
      primaryLabel: '闽教版小学英语（兼容新课标 PEP 核心）',
      juniorEdition: 'pep',
      juniorLabel: '仁爱版初中英语（兼容新课标人教体系）',
      seniorEdition: 'pep',
      seniorLabel: '人教版 / 北师大版高中英语',
      examBankId: 'national_prov',
      examProfileName: '福州及福建全省统一中考考情',
      pastExamYearsLabel: '福建省统一中考近3年真题库',
      examHighlights: [
        '福建全省统一中考听力 30 分',
        '单项选择（15 题）+ 完形填空（10 题）',
        '阅读理解 + 五选五还原 + 情景交际',
        '看图写话 + 短文综合填词 + 书面表达',
      ],
    }),
  },
  {
    id: 'xiamen',
    name: '厦门市',
    province: '福建省',
    districts: makeUniformDistricts('xm', ['思明区', '湖里区', '集美区'], {
      primaryEdition: 'fltrp',
      primaryLabel: '外研版一年级起点小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '厦门及福建全省统一中考考情',
      pastExamYearsLabel: '福建省统一中考及厦门近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'fujian_other',
    name: '福建省其他地市（泉州/漳州/莆田等）',
    province: '福建省',
    districts: makeUniformDistricts('fj_oth', ['泉州/漳州主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '闽教版小学英语',
      juniorEdition: 'pep',
      juniorLabel: '仁爱版 / 人教版初中英语',
      seniorEdition: 'pep',
      seniorLabel: '人教版 / 北师大版高中英语',
      examBankId: 'national_prov',
      examProfileName: '福建全省统一中考考情',
      pastExamYearsLabel: '福建省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 18. 江西省 ====================
  {
    id: 'nanchang',
    name: '南昌市',
    province: '江西省',
    districts: makeUniformDistricts('nc', ['东湖区', '西湖区', '红谷滩区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '南昌及江西全省统一中考考情',
      pastExamYearsLabel: '江西省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'jiangxi_other',
    name: '江西省其他地市（赣州/九江/上饶等）',
    province: '江西省',
    districts: makeUniformDistricts('jx_oth', ['赣州/九江主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '江西全省统一中考考情',
      pastExamYearsLabel: '江西省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 19. 山西省 ====================
  {
    id: 'taiyuan',
    name: '太原市',
    province: '山西省',
    districts: makeUniformDistricts('ty', ['小店区', '迎泽区', '杏花岭区', '万柏林区'], {
      primaryEdition: 'fltrp',
      primaryLabel: '外研版 / 人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语（山西主流）',
      examBankId: 'national_prov',
      examProfileName: '太原及山西全省统一中考考情',
      pastExamYearsLabel: '山西省统一中考近3年真题库',
      examHighlights: [
        '山西全省统一中考听力 20 分',
        '补全对话 + 完形填空',
        '五篇多元阅读理解（含五选五+任务型思维图）',
        '语篇盲填 + 方框选词填空 + 书面表达',
      ],
    }),
  },
  {
    id: 'shanxi_other',
    name: '山西省其他地市（大同/长治/临汾/运城等）',
    province: '山西省',
    districts: makeUniformDistricts('sx_oth', ['大同/长治/运城主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP / 外研版小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版 / 人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '山西全省统一中考考情',
      pastExamYearsLabel: '山西省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 20. 吉林省 ====================
  {
    id: 'changchun',
    name: '长春市',
    province: '吉林省',
    districts: makeUniformDistricts('cc', ['朝阳区', '南关区', '净月高新区', '宽城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP / 长春版小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '长春及吉林全省统一中考考情',
      pastExamYearsLabel: '吉林省及长春近3年中考真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'jilin_other',
    name: '吉林省其他地市（吉林市/延边/通化等）',
    province: '吉林省',
    districts: makeUniformDistricts('jl_oth', ['吉林市/延边主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '吉林全省统一中考考情',
      pastExamYearsLabel: '吉林省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 21. 黑龙江省 ====================
  {
    id: 'harbin',
    name: '哈尔滨市',
    province: '黑龙江省',
    districts: makeUniformDistricts('hrb', ['南岗区', '道里区', '香坊区', '松北区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语（五四制衔接）',
      juniorEdition: 'pep',
      juniorLabel: '人教版五四制 / 新课标 PEP 初中英语',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语（黑龙江主流）',
      examBankId: 'national_prov',
      examProfileName: '哈尔滨及黑龙江中考考情',
      pastExamYearsLabel: '黑龙江及哈尔滨近3年中考真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'heilongjiang_other',
    name: '黑龙江省其他地市（大庆/齐齐哈尔/牡丹江等）',
    province: '黑龙江省',
    districts: makeUniformDistricts('hl_oth', ['大庆/齐齐哈尔主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版初中英语',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版 / 人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '黑龙江省各地市中考考情',
      pastExamYearsLabel: '黑龙江省近3年中考真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 22. 海南省 ====================
  {
    id: 'haikou',
    name: '海口市',
    province: '海南省',
    districts: makeUniformDistricts('hk', ['龙华区', '美兰区', '秀英区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP / 科普版小学英语',
      juniorEdition: 'fltrp',
      juniorLabel: '外研版新标准（部分市县用人教版）',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语',
      examBankId: 'national_prov',
      examProfileName: '海口及海南全省统一中考考情',
      pastExamYearsLabel: '海南省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'hainan_other',
    name: '海南省其他市县（三亚/儋州/文昌等）',
    province: '海南省',
    districts: makeUniformDistricts('hi_oth', ['三亚主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP / 外研版小学英语',
      juniorEdition: 'fltrp',
      juniorLabel: '外研版 / 人教版初中英语',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语',
      examBankId: 'national_prov',
      examProfileName: '海南全省统一中考考情',
      pastExamYearsLabel: '海南省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 23. 贵州省 ====================
  {
    id: 'guiyang',
    name: '贵阳市',
    province: '贵州省',
    districts: makeUniformDistricts('gy', ['云岩区', '南明区', '观山湖区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '贵阳及贵州全省统一中考考情',
      pastExamYearsLabel: '贵州省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'guizhou_other',
    name: '贵州省其他地市（遵义/毕节/六盘水等）',
    province: '贵州省',
    districts: makeUniformDistricts('gz_oth', ['遵义主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '贵州全省统一中考考情',
      pastExamYearsLabel: '贵州省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 24. 云南省 ====================
  {
    id: 'kunming',
    name: '昆明市',
    province: '云南省',
    districts: makeUniformDistricts('km', ['五华区', '盘龙区', '西山区', '官渡区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '昆明及云南全省统一中考考情',
      pastExamYearsLabel: '云南省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'yunnan_other',
    name: '云南省其他地州（大理/曲靖/玉溪等）',
    province: '云南省',
    districts: makeUniformDistricts('yn_oth', ['大理/曲靖主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '云南全省统一中考考情',
      pastExamYearsLabel: '云南省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 25. 甘肃省 ====================
  {
    id: 'lanzhou',
    name: '兰州市',
    province: '甘肃省',
    districts: makeUniformDistricts('lz', ['城关区', '七里河区', '安宁区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'hebei',
      juniorLabel: '冀教版初中英语（兰州部分校兼人教）',
      seniorEdition: 'bnu',
      seniorLabel: '北师大版高中英语（甘肃主流）',
      examBankId: 'he_prov',
      examProfileName: '兰州及甘肃全省统一中考考情',
      pastExamYearsLabel: '甘肃省/兰州近3年中考真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'gansu_other',
    name: '甘肃省其他地市（天水/酒泉/白银等）',
    province: '甘肃省',
    districts: makeUniformDistricts('gs_oth', ['天水/酒泉主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'hebei',
      juniorLabel: '冀教版 / 人教版初中英语',
      seniorEdition: 'bnu',
      seniorLabel: '北师大版 / 人教版高中英语',
      examBankId: 'he_prov',
      examProfileName: '甘肃全省统一中考考情',
      pastExamYearsLabel: '甘肃省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 26. 青海省 ====================
  {
    id: 'xining',
    name: '西宁市',
    province: '青海省',
    districts: makeUniformDistricts('xn', ['城西区', '城中区', '城东区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '西宁及青海全省统一中考考情',
      pastExamYearsLabel: '青海省统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 27. 内蒙古自治区 ====================
  {
    id: 'hohhot',
    name: '呼和浩特市',
    province: '内蒙古自治区',
    districts: makeUniformDistricts('hhht', ['新城区', '赛罕区', '回民区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版 / 外研版高中英语',
      examBankId: 'national_prov',
      examProfileName: '呼和浩特及内蒙古统一中考考情',
      pastExamYearsLabel: '内蒙古近3年中考真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'neimenggu_other',
    name: '内蒙古其他盟市（包头/鄂尔多斯/赤峰等）',
    province: '内蒙古自治区',
    districts: makeUniformDistricts('nm_oth', ['包头/鄂尔多斯主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '内蒙古自治区统一中考考情',
      pastExamYearsLabel: '内蒙古近3年中考真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 28. 广西壮族自治区 ====================
  {
    id: 'nanning',
    name: '南宁市',
    province: '广西壮族自治区',
    districts: makeUniformDistricts('nn', ['青秀区', '西乡塘区', '兴宁区', '良庆区'], {
      primaryEdition: 'fltrp',
      primaryLabel: '外研版新标准小学英语（三年级起点）',
      juniorEdition: 'fltrp',
      juniorLabel: '外研版新标准初中英语（2024新课标）',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语（广西主流）',
      examBankId: 'national_prov',
      examProfileName: '南宁及广西全区统一中考考情',
      pastExamYearsLabel: '广西全区统一中考近3年真题库',
      examHighlights: [
        '广西全区统一中考听力 30 分',
        '单项选择 + 补全对话 + 完形填空',
        '阅读判断 + 阅读选择 + 选词填空',
        '贴近校园生活主题书面表达',
      ],
    }),
  },
  {
    id: 'guangxi_other',
    name: '广西其他地市（柳州/桂林/玉林等）',
    province: '广西壮族自治区',
    districts: makeUniformDistricts('gx_oth', ['柳州/桂林主城区'], {
      primaryEdition: 'fltrp',
      primaryLabel: '外研版新标准小学英语',
      juniorEdition: 'fltrp',
      juniorLabel: '外研版新标准初中英语',
      seniorEdition: 'fltrp',
      seniorLabel: '外研版高中英语',
      examBankId: 'national_prov',
      examProfileName: '广西全区统一中考考情',
      pastExamYearsLabel: '广西全区统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 29. 西藏自治区 ====================
  {
    id: 'lhasa',
    name: '拉萨市',
    province: '西藏自治区',
    districts: makeUniformDistricts('ls', ['城关区', '堆龙德庆区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '拉萨及西藏全区统一中考考情',
      pastExamYearsLabel: '西藏全区统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 30. 宁夏回族自治区 ====================
  {
    id: 'yinchuan',
    name: '银川市',
    province: '宁夏回族自治区',
    districts: makeUniformDistricts('yc', ['兴庆区', '金凤区', '西夏区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '银川及宁夏全区统一中考考情',
      pastExamYearsLabel: '宁夏全区统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },

  // ==================== 31. 新疆维吾尔自治区 ====================
  {
    id: 'urumqi',
    name: '乌鲁木齐市',
    province: '新疆维吾尔自治区',
    districts: makeUniformDistricts('wlmq', ['天山区', '沙依巴克区', '新市区', '水磨沟区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP（2024新课标）',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '乌鲁木齐及新疆全区统一中考考情',
      pastExamYearsLabel: '新疆全区统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
  {
    id: 'xinjiang_other',
    name: '新疆其他地州（昌吉/克拉玛依/喀什/伊犁等）',
    province: '新疆维吾尔自治区',
    districts: makeUniformDistricts('xj_oth', ['昌吉/伊犁/喀什主城区'], {
      primaryEdition: 'pep',
      primaryLabel: '人教版 PEP 小学英语',
      juniorEdition: 'pep',
      juniorLabel: '人教版新版 PEP',
      seniorEdition: 'pep',
      seniorLabel: '人教版高中英语',
      examBankId: 'national_prov',
      examProfileName: '新疆全区统一中考考情',
      pastExamYearsLabel: '新疆全区统一中考近3年真题库',
      examHighlights: NATIONAL_PROV_HIGHLIGHTS,
    }),
  },
];

export const DEFAULT_REGION_PROFILE: StudentRegionStudyProfile = {
  province: '北京市',
  cityId: 'beijing',
  districtId: 'haidian',
  cityName: '北京市',
  districtName: '海淀区',
  studyMode: 'sprint',
  sprintDaysLeft: 30,
  sprintGoalLabel: '期末 + 国际高中突击',
};

const REGION_STORAGE_PREFIX = 'delta_lexicon_region_v1_';

export function getChinaProvinces(): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const city of CHINA_CITY_REGIONS) {
    if (!seen.has(city.province)) {
      seen.add(city.province);
      result.push(city.province);
    }
  }
  return result;
}

export function getCitiesByProvince(province: string): CityRegionSpec[] {
  const matched = CHINA_CITY_REGIONS.filter((c) => c.province === province);
  return matched.length > 0 ? matched : [CHINA_CITY_REGIONS[0]];
}

function getStageBand(grade: number): 'primary' | 'junior' | 'senior' {
  if (grade <= 6) return 'primary';
  if (grade <= 9) return 'junior';
  return 'senior';
}

function getSeniorExamProfile(province: string, cityName: string): {
  examProfileName: string;
  pastExamTag: string;
  pastExamYearsLabel: string;
  examHighlights: string[];
} {
  if (province === '北京市') {
    return {
      examProfileName: '北京高考英语全真考情（听说机考 + 笔试）',
      pastExamTag: '北京高考英语近3年真题与海淀/西城一二模题库',
      pastExamYearsLabel: '北京高考近3年真题与海淀/西城一二模库',
      examHighlights: [
        '北京高考听说机考 50 分（一年两考取最高）',
        '完形填空（10 题）+ 语法填空（三篇语篇）',
        '四篇深度阅读 + 七选五信息还原',
        '阅读表达主观作答（含 20 词开放思辨题）',
        '应用文写作（邮件/演讲/建议信 100 词+）',
      ],
    };
  }
  if (province === '上海市') {
    return {
      examProfileName: '上海春/秋高考英语独立卷考情',
      pastExamTag: '上海春/秋高考英语近3年真题与区一二模题库',
      pastExamYearsLabel: '上海高考近3年真题库',
      examHighlights: [
        '上海高考听说测试 10 分 + 听力 25 分',
        '语法填空（10 题）+ 十一选十词汇语篇',
        '完形填空（15 题）+ 阅读理解 + 六选四',
        '概要写作（60 词以内信息提炼）',
        '汉译英句子翻译 + 议论/应用大作文',
      ],
    };
  }
  if (province === '天津市') {
    return {
      examProfileName: '天津高考英语独立卷考情（一年两考）',
      pastExamTag: '天津高考英语独立卷近3年真题库',
      pastExamYearsLabel: '天津高考近3年真题库',
      examHighlights: [
        '天津特色单项填空（15 题高频动词与句式）',
        '完形填空（20 题长语篇逻辑）',
        '四篇高阶阅读理解 + 阅读表达回答问题',
        '书信/演讲类情景写作（不少于 100 词）',
      ],
    };
  }
  if (province === '浙江省') {
    return {
      examProfileName: '浙江首考/高考英语（新高考 I 卷）考情',
      pastExamTag: '浙江首考与新高考 I 卷近3年真题库',
      pastExamYearsLabel: '浙江首考/新高考 I 卷近3年真题库',
      examHighlights: [
        '1 月首考 + 6 月高考（一年两考取最高）',
        '听力 30 分 + 四篇阅读 + 七选五还原',
        '完形填空（15 题）+ 语法填空（10 题）',
        '应用文写作（15 分）+ 读后续写（25 分）',
      ],
    };
  }
  return {
    examProfileName: `${cityName} / 新高考全国卷高中英语考情`,
    pastExamTag: `${province}新高考全国卷近3年真题与省联考题库`,
    pastExamYearsLabel: '新高考全国卷近3年真题库',
    examHighlights: [
      '新高考全国卷听力 30 分',
      '四篇高阶阅读理解 + 七选五信息还原',
      '完形填空（15 题）+ 语篇语法填空（10 题）',
      '应用文写作（15 分）+ 读后续写（25 分）',
    ],
  };
}

function getPrimaryExamProfile(
  cityName: string,
  districtName: string,
  editionLabel: string
): {
  examProfileName: string;
  pastExamTag: string;
  pastExamYearsLabel: string;
  examHighlights: string[];
} {
  const shortDistrict = districtName.includes('其他区县') ? '' : `·${districtName}`;
  return {
    examProfileName: `${cityName}${shortDistrict}小学期末与小升初衔接考情`,
    pastExamTag: `${cityName}${shortDistrict}小学期末与小升初真题库`,
    pastExamYearsLabel: `${cityName}${shortDistrict}近3年小学期末/小升初真题库`,
    examHighlights: [
      `紧扣 ${editionLabel} 单元核心词句与自然拼读`,
      '听力看图选词 + 情景对话应答',
      '基础词形与时态（一般现在/现在进行/一般过去）',
      '图文短篇阅读理解 + 信息判断',
      '小升初看图写话 / 50词微短文表达',
    ],
  };
}

export function matchRegionCurriculum(
  cityId: string,
  districtId: string,
  grade: number
): MatchedRegionCurriculum {
  const city = CHINA_CITY_REGIONS.find((c) => c.id === cityId) ?? CHINA_CITY_REGIONS[0];
  const district = city.districts.find((d) => d.id === districtId) ?? city.districts[0];
  const stageBand = getStageBand(grade);

  const edition: RegionEditionId =
    stageBand === 'primary'
      ? district.primaryEdition
      : stageBand === 'junior'
        ? district.juniorEdition
        : district.seniorEdition;

  const editionDisplayName =
    stageBand === 'primary'
      ? district.primaryLabel
      : stageBand === 'junior'
        ? district.juniorLabel
        : district.seniorLabel;

  if (stageBand === 'primary') {
    const primaryExam = getPrimaryExamProfile(city.name, district.name, editionDisplayName);
    return {
      province: city.province,
      cityName: city.name,
      districtName: district.name,
      edition,
      editionDisplayName,
      stageBand,
      examBankId: district.examBankId,
      pastExamTag: primaryExam.pastExamTag,
      pastExamYearsLabel: primaryExam.pastExamYearsLabel,
      examProfileName: primaryExam.examProfileName,
      examHighlights: primaryExam.examHighlights,
    };
  }

  if (stageBand === 'senior') {
    const seniorExam = getSeniorExamProfile(city.province, city.name);
    return {
      province: city.province,
      cityName: city.name,
      districtName: district.name,
      edition,
      editionDisplayName,
      stageBand,
      examBankId: district.examBankId,
      pastExamTag: seniorExam.pastExamTag,
      pastExamYearsLabel: seniorExam.pastExamYearsLabel,
      examProfileName: seniorExam.examProfileName,
      examHighlights: seniorExam.examHighlights,
    };
  }

  return {
    province: city.province,
    cityName: city.name,
    districtName: district.name,
    edition,
    editionDisplayName,
    stageBand,
    examBankId: district.examBankId,
    pastExamTag: district.pastExamYearsLabel,
    pastExamYearsLabel: district.pastExamYearsLabel,
    examProfileName: district.examProfileName,
    examHighlights: district.examHighlights,
  };
}

export function normalizeProfile(raw: Partial<StudentRegionStudyProfile> | null | undefined): StudentRegionStudyProfile {
  const city =
    CHINA_CITY_REGIONS.find((c) => c.id === raw?.cityId) ??
    CHINA_CITY_REGIONS.find((c) => c.id === DEFAULT_REGION_PROFILE.cityId) ??
    CHINA_CITY_REGIONS[0];
  const district =
    city.districts.find((d) => d.id === raw?.districtId) ?? city.districts[0];

  const studyMode: StudyMode = raw?.studyMode === 'daily' ? 'daily' : 'sprint';
  const daysRaw = typeof raw?.sprintDaysLeft === 'number' && Number.isFinite(raw.sprintDaysLeft)
    ? Math.round(raw.sprintDaysLeft)
    : DEFAULT_REGION_PROFILE.sprintDaysLeft;
  const sprintDaysLeft = Math.max(1, Math.min(180, daysRaw));
  const sprintGoalLabel =
    typeof raw?.sprintGoalLabel === 'string' && raw.sprintGoalLabel.trim().length > 0
      ? raw.sprintGoalLabel.trim().slice(0, 40)
      : DEFAULT_REGION_PROFILE.sprintGoalLabel;

  return {
    province: city.province,
    cityId: city.id,
    districtId: district.id,
    cityName: city.name,
    districtName: district.name,
    studyMode,
    sprintDaysLeft,
    sprintGoalLabel,
    dailyFullRewardClaimedDate:
      typeof raw?.dailyFullRewardClaimedDate === 'string'
        ? raw.dailyFullRewardClaimedDate
        : undefined,
  };
}

export function loadRegionStudyProfile(accountId: string): StudentRegionStudyProfile {
  const safeId = (accountId || 'default').trim().toLowerCase() || 'default';
  try {
    const raw = localStorage.getItem(`${REGION_STORAGE_PREFIX}${safeId}`);
    if (!raw) return { ...DEFAULT_REGION_PROFILE };
    const parsed = JSON.parse(raw) as Partial<StudentRegionStudyProfile>;
    return normalizeProfile(parsed);
  } catch {
    return { ...DEFAULT_REGION_PROFILE };
  }
}

export function saveRegionStudyProfile(accountId: string, profile: StudentRegionStudyProfile): void {
  const safeId = (accountId || 'default').trim().toLowerCase() || 'default';
  const normalized = normalizeProfile(profile);
  try {
    localStorage.setItem(`${REGION_STORAGE_PREFIX}${safeId}`, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
}

const SKILL_ZH_LABELS: Record<SkillDimension, string> = {
  vocab: '词汇',
  grammar: '语法',
  listening: '听力',
  cloze: '完形',
  reading: '阅读',
  writing: '写作',
};

function findWeakestSkillLabel(state: PlayerState): string {
  const dims: SkillDimension[] = ['vocab', 'grammar', 'listening', 'cloze', 'reading', 'writing'];
  let weakest: SkillDimension = 'grammar';
  let lowestRate = 1.01;
  let hasData = false;

  for (const d of dims) {
    const stat = state.dimensionStats[d];
    if (stat && stat.total > 0) {
      hasData = true;
      const rate = stat.correct / stat.total;
      if (rate < lowestRate) {
        lowestRate = rate;
        weakest = d;
      }
    }
  }
  return hasData ? `${SKILL_ZH_LABELS[weakest]}（正确率 ${Math.round(lowestRate * 100)}%）` : '基础地基词汇与时态语法';
}

export function computeDailyFullPlan(
  state: PlayerState,
  profile: StudentRegionStudyProfile,
  todayKey: string
): DailyFullPlanSummary {
  const isSprint = profile.studyMode === 'sprint';
  const todayLog = state.dailyLogs[todayKey];
  const dim = state.dimensionStats;

  const priorLogs = Object.entries(state.dailyLogs || {}).filter(
    ([d, log]) =>
      d !== todayKey &&
      (log.activeSeconds > 0 ||
        log.raidsCompleted > 0 ||
        log.vocabPracticed > 0 ||
        log.grammarAnswered > 0 ||
        log.writingCompleted > 0)
  );

  const priorRaids = priorLogs.reduce((sum, [, log]) => sum + Math.max(1, log.raidsCompleted), 0);
  const todayIntelDone = Boolean(todayLog?.phasesDone?.intel);
  const todayRaids = todayLog?.raidsCompleted ?? 0;

  // Deterministic today-scoped counts for dimensions tracked cumulatively on PlayerState
  const listeningCurrent =
    priorLogs.length === 0
      ? dim.listening.total
      : Math.max(
          todayIntelDone && todayRaids > 0 ? 1 : 0,
          dim.listening.total - Math.min(dim.listening.total, priorRaids * 2 + Math.min(2, priorLogs.length))
        );

  const clozeCurrent =
    priorLogs.length === 0
      ? dim.cloze.total
      : Math.max(
          todayIntelDone && todayRaids > 0 ? 1 : 0,
          dim.cloze.total - Math.min(dim.cloze.total, priorRaids * 2 + Math.min(1, priorLogs.length))
        );

  const readingCurrent =
    priorLogs.length === 0
      ? dim.reading.total
      : Math.max(
          todayIntelDone && todayRaids > 0 ? 1 : 0,
          dim.reading.total - Math.min(dim.reading.total, priorRaids + Math.min(3, priorLogs.length))
        );

  const vocabCurrent = todayLog?.vocabPracticed ?? 0;
  const grammarCurrent = todayLog?.grammarAnswered ?? 0;
  const writingCurrent = todayLog?.writingCompleted ?? 0;

  const targets = isSprint
    ? { vocab: 20, grammar: 10, listening: 6, cloze: 6, reading: 6, writing: 1 }
    : { vocab: 10, grammar: 5, listening: 3, cloze: 3, reading: 3, writing: 1 };

  const items: DailySkillTaskItem[] = [
    {
      id: 'vocab',
      label: isSprint ? '核心词汇 + 跨年级补漏突击' : '课本同步词汇听写',
      subtitle: isSprint
        ? '高频考纲词 + 前置漏词双倍听拼过关'
        : '每日同步新词认读、发音跟读与拼写巩固',
      current: vocabCurrent,
      target: targets.vocab,
      done: vocabCurrent >= targets.vocab,
      targetTab: 'vocab',
      actionLabel: isSprint ? '去词汇冲刺' : '去背单词',
    },
    {
      id: 'grammar',
      label: isSprint ? '真题语法排雷 + 弱项攻坚' : '同步语法句型巩固',
      subtitle: isSprint
        ? '按本地区历年真题专攻易错时态、从句与词形'
        : '本单元高频语法公式与词形手打演练',
      current: grammarCurrent,
      target: targets.grammar,
      done: grammarCurrent >= targets.grammar,
      targetTab: 'grammar',
      actionLabel: isSprint ? '去语法攻坚' : '去练语法',
    },
    {
      id: 'listening',
      label: isSprint ? '全真听说机考高密精听' : '每日电台听说磨耳朵',
      subtitle: isSprint
        ? '紧贴本地区中考/期末听说机考语速与抓关键词'
        : '原声情景对话跟听与听后信息捕捉',
      current: listeningCurrent,
      target: targets.listening,
      done: listeningCurrent >= targets.listening,
      targetTab: 'ops',
      actionLabel: isSprint ? '去听说冲刺' : '去练听力',
    },
    {
      id: 'cloze',
      label: isSprint ? '真题完形限时破译' : '完形语境逻辑训练',
      subtitle: isSprint
        ? '攻坚高区分度上下文复现、情感线与实词辨析'
        : '结合语篇线索精准破解完形高频挖空',
      current: clozeCurrent,
      target: targets.cloze,
      done: clozeCurrent >= targets.cloze,
      targetTab: 'raid',
      actionLabel: isSprint ? '去完形攻坚' : '去练完形',
    },
    {
      id: 'reading',
      label: isSprint ? '真题深度阅读 + 压轴提速' : '每日语篇阅读理解',
      subtitle: isSprint
        ? '强化细节定位、信息匹配与推理判断压轴题'
        : '培养精准回文定位与主旨归纳习惯',
      current: readingCurrent,
      target: targets.reading,
      done: readingCurrent >= targets.reading,
      targetTab: 'ops',
      actionLabel: isSprint ? '去阅读冲刺' : '去练阅读',
    },
    {
      id: 'writing',
      label: isSprint ? '考场限时高分作文实战' : '每日话题语段写作',
      subtitle: isSprint
        ? '套用高分升级句型完成 1 篇考场标准作文并评分'
        : '完成 1 篇课本同步主题句子拼装与短文输出',
      current: writingCurrent,
      target: targets.writing,
      done: writingCurrent >= targets.writing,
      targetTab: 'writing',
      actionLabel: isSprint ? '去限时写作' : '去写短文',
    },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const totalCount = items.length;
  const allDone = completedCount === totalCount;
  const rewardClaimedToday = profile.dailyFullRewardClaimedDate === todayKey;

  const pendingBounties = (state.wrongBounties || []).filter((b) => !b.defeated).length;
  const weakestLabel = findWeakestSkillLabel(state);
  const g7Cleared = state.sectorProgress?.G7?.raidsCleared ?? 0;

  const sprintCatchupNote = isSprint
    ? `距目标「${profile.sprintGoalLabel}」仅剩 ${profile.sprintDaysLeft} 天：优先清剿黑名单 ${pendingBounties} 道待复仇错题${
        g7Cleared < 2 ? ' + 前置年级基础补漏（G7 地基未稳）' : ''
      }，重点拉升当前短板【${weakestLabel}】，今日六维全部达标再冲高分！`
    : undefined;

  return {
    mode: profile.studyMode,
    modeTitle: isSprint ? '考前突击冲刺模式' : '日常稳步学习模式',
    modeDesc: isSprint
      ? '高强度六维全覆盖 + 跨年级前置补漏 + 错题黑名单清零，直击短期提分上限'
      : '每天 25–35 分钟覆盖词汇/语法/听力/完形/阅读/写作六大能力，稳扎稳打不偏科',
    sprintDaysLeft: profile.sprintDaysLeft,
    sprintGoalLabel: profile.sprintGoalLabel,
    sprintCatchupNote,
    items,
    completedCount,
    totalCount,
    allDone,
    rewardClaimedToday,
  };
}

/**
 * Authentic Region-Specific Local Past-Exam Sample Bank
 * Aligned strictly to each region's real exam blueprint & textbook conventions.
 */
const LOCAL_PAST_EXAM_BANK: LocalPastExamQuestion[] = [
  // ---------- 北京海淀 / 西城 / 北京全市 (bj_haidian / bj_xicheng / bj_city) ----------
  {
    id: 'past-bj-jr-1',
    examBankId: 'bj_haidian',
    regionLabel: '北京海淀 / 北京中考',
    yearSource: '2024 北京海淀八上期末真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: '— Did you buy ______ for your grandparents when you visited Xi’an?\n— Yes, I bought them some hand-made tea.',
    options: ['special anything', 'anything special', 'special something', 'something special'],
    answerIndex: 1,
    explanation: '疑问句中用不定代词 anything，且形容词修饰复合不定代词必须后置，故为 anything special。',
    examTip: '北京海淀期末与中考单选极常在真实对话情境中考查复合不定代词+形容词后置。',
  },
  {
    id: 'past-bj-jr-2',
    examBankId: 'bj_haidian',
    regionLabel: '北京海淀 / 北京中考',
    yearSource: '2024 北京中考真题风格',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: 'My sister ______ volunteering at the community library since she entered Grade 8.',
    options: ['keeps', 'kept', 'has kept', 'will keep'],
    answerIndex: 2,
    explanation: 'since + 一般过去时从句（since she entered Grade 8）是现在完成时的铁板标志词，主句用 has kept。',
    examTip: '北京中考单选每年必考 2-3 道情境时态题，抓准 since / while / by the time 时间锚点即可秒杀。',
  },
  {
    id: 'past-bj-jr-3',
    examBankId: 'bj_haidian',
    regionLabel: '北京海淀 / 北京中考',
    yearSource: '2025 北京海淀期末阅读表达思维题',
    stageBand: 'junior',
    skillTag: '阅读推断',
    prompt: 'In the passage, after failing the robotics test twice, Leo wrote down every wire mistake in a small notebook and fixed the sensor step by step. Which word best describes Leo?',
    options: ['Careless', 'Patient and thoughtful', 'Shy and quiet', 'Impatient'],
    answerIndex: 1,
    explanation: '两次失败后没有放弃，而是记录每处线路失误并逐步排查修复，体现出“有耐心且善于思考（patient and thoughtful）”。',
    examTip: '北京海淀阅读与完形高度偏爱“人物品质与成长转变”推理题，务必回归具体动作细节而非主观臆测。',
  },
  {
    id: 'past-bj-jr-4',
    examBankId: 'bj_xicheng',
    regionLabel: '北京西城 / 北京中考',
    yearSource: '2024 北京西城八年级期末真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: '— Could you tell me ______ the Science Museum opens on Sundays?\n— At 9:00 a.m.',
    options: ['when does', 'when', 'what time does', 'where'],
    answerIndex: 1,
    explanation: '宾语从句必须使用陈述句语序（排除 A、C），且答句为具体时间 At 9:00 a.m.，故连接词选 when。',
    examTip: '北京中考单选压轴第 12 题常年固定考查“宾语从句三要素：语序 + 引导词 + 时态”。',
  },
  {
    id: 'past-bj-jr-5',
    examBankId: 'bj_city',
    regionLabel: '北京市统一中考',
    yearSource: '2024 北京市中考英语真题改编',
    stageBand: 'junior',
    skillTag: '听说应答',
    prompt: '【北京听说机考·听后选择思维】W: I heard you joined the school drone club. Why did you choose it?\nM: I want to design a smart drone that can deliver medicine in mountains.\nQ: Why did the boy join the drone club?',
    options: [
      'To win a photography prize.',
      'To build a drone for delivering medicine.',
      'Because his best friend asked him to.',
      'To practice flying drones after class.',
    ],
    answerIndex: 1,
    explanation: '男生明确说出目的：design a smart drone that can deliver medicine in mountains，对应同义转述 B。',
    examTip: '北京听说机考重“同义转述”，听到 want to design...deliver medicine 立刻锁定 build...for delivering medicine。',
  },
  {
    id: 'past-bj-sr-1',
    examBankId: 'bj_haidian',
    regionLabel: '北京高考 / 海淀一模',
    yearSource: '2024 北京高考英语语法填空改编',
    stageBand: 'senior',
    skillTag: '语法填空',
    prompt: '______ (inspire) by the ancient bronze artifacts in the museum, the student created a digital 3D guide for visitors.',
    options: ['Inspiring', 'Inspired', 'To inspire', 'Having inspiring'],
    answerIndex: 1,
    explanation: '主句主语 the student 与 inspire 之间为逻辑被动关系（“受到青铜器启发”），用过去分词 Inspired 作原因状语。',
    examTip: '北京高考语篇语法填空高频考查非谓语动词与主语的逻辑主被动关系。',
  },
  {
    id: 'past-bj-pr-1',
    examBankId: 'bj_haidian',
    regionLabel: '北京小学 / 小升初',
    yearSource: '2025 北京海淀五六年级期末真题改编',
    stageBand: 'primary',
    skillTag: '单项选择',
    prompt: 'Look! The children ______ kites happily on the grass in Haidian Park.',
    options: ['fly', 'flew', 'are flying', 'will fly'],
    answerIndex: 2,
    explanation: '句首出现 Look! 提示动作正在发生，需用现在进行时 be + doing，主语 The children 为复数，故选 are flying。',
    examTip: '北京小学高段期末必考 Look!/Listen!（现在进行时）与 yesterday/last week（一般过去时）标志词区分。',
  },

  // ---------- 上海市 (sh_city) ----------
  {
    id: 'past-sh-jr-1',
    examBankId: 'sh_city',
    regionLabel: '上海市中考 / 区一模',
    yearSource: '2024 上海中考语法选择真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: '______ useful advice the engineer gave us on saving electricity at home!',
    options: ['What', 'What a', 'How', 'How a'],
    answerIndex: 0,
    explanation: '中心词 advice 为不可数名词，感叹句结构为 What + adj. + 不可数名词 + 主谓！不可加不定冠词 a。',
    examTip: '上海中考语法选择高频考不可数名词感叹句（advice / information / weather / progress）。',
  },
  {
    id: 'past-sh-jr-2',
    examBankId: 'sh_city',
    regionLabel: '上海市中考 / 徐汇浦东一模',
    yearSource: '2024 上海徐汇一模语法选择改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: 'You ______ worry about the science project; our team has already tested the model twice.',
    options: ['mustn’t', 'needn’t', 'can’t', 'shouldn’t'],
    answerIndex: 1,
    explanation: '后句说明团队已测试两次，语境表达“不必担心（needn’t）”，而非“禁止（mustn’t）”。',
    examTip: '上海中考情态动词题常考 needn’t（不必）与 mustn’t（严禁）的语境精准区分。',
  },
  {
    id: 'past-sh-jr-3',
    examBankId: 'sh_city',
    regionLabel: '上海市中考',
    yearSource: '2025 上海中考词性转换真题风格',
    stageBand: 'junior',
    skillTag: '词汇运用',
    prompt: '【词性转换】With the ______ (develop) of clean energy, more electric buses are running in Shanghai.',
    options: ['develop', 'developing', 'development', 'developed'],
    answerIndex: 2,
    explanation: '介词 with + the + 名词 + of 构成固定搭配 with the development of（随着……的发展）。',
    examTip: '上海中考词性转换（8 题）是拉分利器，看到 the ___ of 直接锁定名词形式！',
  },
  {
    id: 'past-sh-sr-1',
    examBankId: 'sh_city',
    regionLabel: '上海高考英语',
    yearSource: '2024 上海春考/秋考语法填空风格',
    stageBand: 'senior',
    skillTag: '语法填空',
    prompt: 'The historic library, ______ roof was restored using traditional timber skills, reopened to young readers last month.',
    options: ['which', 'that', 'whose', 'where'],
    answerIndex: 2,
    explanation: '非限制性定语从句中，roof 与先行词 library 构成所属关系（“图书馆的屋顶”），故用关系代词 whose。',
    examTip: '上海高考语法填空高频考查非限制性定语从句中 whose / where / which 的精准区分。',
  },

  // ---------- 江苏省 译林版 (js_city) ----------
  {
    id: 'past-js-jr-1',
    examBankId: 'js_city',
    regionLabel: '江苏南京/苏州/无锡译林中考',
    yearSource: '2024 江苏苏州中考真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: '— Why didn’t you answer my phone just now?\n— Sorry, I ______ a model bridge for tomorrow’s physics fair.',
    options: ['make', 'made', 'was making', 'have made'],
    answerIndex: 2,
    explanation: '语境指“刚才你打电话那一刻我正在制作模型桥”，用过去进行时 was making。',
    examTip: '江苏译林版中考单选最爱用“刚才为什么没接电话/没听到”场景考过去进行时！',
  },
  {
    id: 'past-js-jr-2',
    examBankId: 'js_city',
    regionLabel: '江苏南京/苏州译林中考',
    yearSource: '2024 江苏南京中考动词短语改编',
    stageBand: 'junior',
    skillTag: '完形微题',
    prompt: 'Before making a final decision, you should ______ both the advantages and the hidden risks.',
    options: ['weigh', 'waste', 'warn', 'wonder'],
    answerIndex: 0,
    explanation: 'weigh advantages and risks 表示“权衡利弊”，契合译林牛津高阶实词辨析风格。',
    examTip: '江苏各地中考单选和完形尤其重视“熟词生义”与精确动词搭配（如 weigh 权衡、cover 涵盖）。',
  },
  {
    id: 'past-js-jr-3',
    examBankId: 'js_city',
    regionLabel: '江苏无锡/南京译林中考',
    yearSource: '2025 江苏译林八上期末词汇运用改编',
    stageBand: 'junior',
    skillTag: '词汇运用',
    prompt: 'Not only the students but also their teacher ______ (be) excited about the Suzhou Museum trip.',
    options: ['is', 'are', 'were', 'be'],
    answerIndex: 0,
    explanation: 'not only...but also... 连接主语遵循“就近原则”，靠近谓语的 their teacher 为单数，故用 is。',
    examTip: '译林牛津重点语法“就近原则”（not only...but also / neither...nor / either...or）为江苏常考点。',
  },

  // ---------- 广东省 广州/深圳 (gd_gz / gd_sz) ----------
  {
    id: 'past-gd-gz-1',
    examBankId: 'gd_gz',
    regionLabel: '广东广州中考',
    yearSource: '2024 广州中考语法选择真题改编',
    stageBand: 'junior',
    skillTag: '语法填空',
    prompt: 'The Lingnan garden is ______ quiet that many painters come here to sketch every weekend.',
    options: ['such', 'so', 'very', 'too'],
    answerIndex: 1,
    explanation: '结构为 so + 形容词（quiet）+ that 从句，表示“如此安静以至于……”。',
    examTip: '广州中考语法选择（15 题）必考 so...that 与 such...that 的语篇快速判定。',
  },
  {
    id: 'past-gd-gz-2',
    examBankId: 'gd_gz',
    regionLabel: '广东广州中考',
    yearSource: '2025 广州沪教版完成句子风格',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: 'It took the volunteers nearly three hours ______ the Pearl River riverbank.',
    options: ['clean', 'cleaning', 'to clean', 'cleaned'],
    answerIndex: 2,
    explanation: '固定句型 It takes/took sb. some time to do sth.（做某事花费某人多长时间）。',
    examTip: '广州完成句子与语法选择常年聚焦 It takes...to do / It is + adj. + of/for sb. to do 句型。',
  },
  {
    id: 'past-gd-sz-1',
    examBankId: 'gd_sz',
    regionLabel: '广东深圳中考',
    yearSource: '2024 深圳中考语法填空真题改编',
    stageBand: 'junior',
    skillTag: '语法填空',
    prompt: 'Shenzhen has built over 1,200 parks so far, making it much ______ (easy) for citizens to enjoy nature.',
    options: ['easy', 'easier', 'easiest', 'easily'],
    answerIndex: 1,
    explanation: '程度副词 much 修饰形容词比较级，且 make it + adj. + for sb. to do sth.，故填 easier。',
    examTip: '深圳中考取消单选后，语法填空 10 题高度集中于比较级、非谓语、词性转换与介词搭配。',
  },
  {
    id: 'past-gd-sz-2',
    examBankId: 'gd_sz',
    regionLabel: '广东深圳中考',
    yearSource: '2025 深圳沪教深港版阅读还原思维',
    stageBand: 'junior',
    skillTag: '阅读推断',
    prompt: '【六选五衔接逻辑】First, check the battery level before flying. ______. Finally, land the drone in an open area away from crowds. Which sentence fits the blank best?',
    options: [
      'Second, keep the controller steady and watch wind speed.',
      'Drones were first invented many years ago.',
      'Some toys are very expensive in malls.',
      'However, I prefer riding a bicycle.',
    ],
    answerIndex: 0,
    explanation: '上下文呈现明显的序数逻辑链 First... → Second... → Finally...，选 A 保持步骤一致与祈使句平行。',
    examTip: '深圳中考六选五最吃香的解题密码：盯紧序数词、指代词（this/they）与段首祈使句结构！',
  },

  // ---------- 浙江省 (zj_prov) ----------
  {
    id: 'past-zj-jr-1',
    examBankId: 'zj_prov',
    regionLabel: '浙江全省统一中考',
    yearSource: '2024 浙江统一中考语法填空改编',
    stageBand: 'junior',
    skillTag: '语法填空',
    prompt: 'The West Lake dragon-boat race ______ (hold) every June and attracts visitors from across China.',
    options: ['holds', 'held', 'is held', 'was held'],
    answerIndex: 2,
    explanation: '主语 race 与 hold 构成被动关系（“被举办”），结合 every June 表经常性事件，用一般现在时被动语态 is held。',
    examTip: '浙江全省统一卷语法填空高频考查“时态 + 语态”双维度叠加判断。',
  },
  {
    id: 'past-zj-jr-2',
    examBankId: 'zj_prov',
    regionLabel: '浙江杭州/宁波统一中考',
    yearSource: '2025 浙江统一中考完形微题改编',
    stageBand: 'junior',
    skillTag: '完形微题',
    prompt: 'Although the trail up the mountain was steep, no one in our class thought of ______ halfway.',
    options: ['giving up', 'putting on', 'looking up', 'turning on'],
    answerIndex: 0,
    explanation: 'Although 引导让步转折，“尽管山路陡峭，但班里没人想过半途放弃（give up）”，介词 of 后接动名词 giving up。',
    examTip: '浙江统一卷 15 题完形注重动词短语语境辨析与转折逻辑信号词（although / yet / instead）。',
  },

  // ---------- 河北省 冀教版 (he_prov) ----------
  {
    id: 'past-he-jr-1',
    examBankId: 'he_prov',
    regionLabel: '河北冀教统一中考',
    yearSource: '2024 河北统一中考短文填空改编',
    stageBand: 'junior',
    skillTag: '语法填空',
    prompt: 'If we ______ (work) together as a team, we will finish the science poster before Friday.',
    options: ['work', 'worked', 'will work', 'are working'],
    answerIndex: 0,
    explanation: 'if 引导条件状语从句遵循“主将从现”原则，主句 will finish 用将来时，从句用一般现在时 work。',
    examTip: '河北统一中考短文填空（15 题）与单选常考“主将从现”与冀教版高频短语搭配。',
  },
  {
    id: 'past-he-jr-2',
    examBankId: 'he_prov',
    regionLabel: '河北石家庄/保定冀教中考',
    yearSource: '2025 河北冀教八年级期末真题改编',
    stageBand: 'junior',
    skillTag: '词汇运用',
    prompt: 'Thanks to our coach’s patient guidance, we won the basketball match ______ (success).',
    options: ['success', 'successful', 'successfully', 'succeed'],
    answerIndex: 2,
    explanation: '此处修饰动词 won，需用副词形式 successfully（成功地）。',
    examTip: '河北短文填空每年必考形容词/名词→副词词形转换，先判所填词修饰动词还是名词！',
  },

  // ---------- 山东省 / 四川省 / 湖北省 / 天津 / 重庆 / 辽宁 / 陕西 / 全国通用 ----------
  {
    id: 'past-sd-jr-1',
    examBankId: 'sd_prov',
    regionLabel: '山东济南/青岛中考',
    yearSource: '2024 山东济南/青岛中考真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: '— How far is it from your school to the Qingdao Olympic Sailing Center?\n— About twenty ______ walk.',
    options: ['minute', 'minutes', 'minute’s', 'minutes’'],
    answerIndex: 3,
    explanation: 'twenty 后接复数名词 minutes，以 s 结尾的复数名词所有格直接加撇号，即 twenty minutes’ walk。',
    examTip: '山东中考高频易错点：复数名词所有格（minutes’ / teachers’）与连字符复合形容词（20-minute）区别。',
  },
  {
    id: 'past-sc-jr-1',
    examBankId: 'sc_cd',
    regionLabel: '四川成都中考 A/B 卷',
    yearSource: '2024 成都中考 A 卷语法真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: 'The Chengdu Research Base is one of ______ places to see giant pandas in the world.',
    options: ['famous', 'more famous', 'the most famous', 'most famous'],
    answerIndex: 2,
    explanation: 'one of + the + 形容词最高级 + 复数名词，表示“最……的之一”，最高级前必须加 the。',
    examTip: '成都 A 卷单选与 B 卷短文填空高频考查 one of the + 最高级 + 复数名词结构。',
  },
  {
    id: 'past-hb-jr-1',
    examBankId: 'hb_wh',
    regionLabel: '湖北武汉独立中考',
    yearSource: '2024 武汉中考单选真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: '— More young people choose to visit the Yellow Crane Tower at night.\n— Yes! The light show really brings ancient poems to ______.',
    options: ['life', 'light', 'line', 'list'],
    answerIndex: 0,
    explanation: '固定搭配 bring...to life 意为“使……栩栩如生/焕发生机”，精准契合武汉单选熟词固定搭配风向。',
    examTip: '武汉独立中考单选以“地道词块与文化情境语用”著称，平时背单词要连同经典搭配一起记！',
  },
  {
    id: 'past-tj-jr-1',
    examBankId: 'tj_city',
    regionLabel: '天津外研统一中考',
    yearSource: '2024 天津中考外研版真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: 'My cousin prefers reading paper books ______ watching short videos before bed.',
    options: ['than', 'to', 'for', 'with'],
    answerIndex: 1,
    explanation: '固定句型 prefer doing A to doing B（比起做 B 更喜欢做 A），介词必须用 to。',
    examTip: '天津外研版中考单选极重视动词固定介词搭配（prefer...to / look forward to / be proud of）。',
  },
  {
    id: 'past-cq-jr-1',
    examBankId: 'cq_city',
    regionLabel: '重庆中考 A/B 卷',
    yearSource: '2024 重庆中考 A 卷语法选择改编',
    stageBand: 'junior',
    skillTag: '语法填空',
    prompt: 'People in Chongqing are used to ______ (climb) steep stairs every day to stay fit.',
    options: ['climb', 'climbed', 'climbing', 'to climb'],
    answerIndex: 2,
    explanation: 'be used to doing sth. 意为“习惯于做某事”，其中 to 为介词，后接动名词 climbing。',
    examTip: '重庆中考高频易混对比：used to do（过去常常）vs be used to doing（习惯于）。',
  },
  {
    id: 'past-ln-jr-1',
    examBankId: 'ln_prov',
    regionLabel: '辽宁统一中考（沈阳/大连）',
    yearSource: '2024 辽宁全省统一中考语篇填空改编',
    stageBand: 'junior',
    skillTag: '语法填空',
    prompt: 'Neither Tom nor his brothers ______ (be) late for the morning training yesterday.',
    options: ['was', 'were', 'is', 'are'],
    answerIndex: 1,
    explanation: 'neither...nor... 遵循就近原则，靠近谓语的 his brothers 为复数，结合 yesterday 用过去时 were。',
    examTip: '辽宁统一卷语篇填空注重“主谓一致 + 时态时间词”双检。',
  },
  {
    id: 'past-sn-jr-1',
    examBankId: 'sn_prov',
    regionLabel: '陕西统一中考（西安）',
    yearSource: '2024 陕西统一中考第一节语法完形改编',
    stageBand: 'junior',
    skillTag: '语法填空',
    prompt: 'The Terracotta Warriors museum is well worth ______, especially for history lovers.',
    options: ['visit', 'to visit', 'visiting', 'visited'],
    answerIndex: 2,
    explanation: '固定搭配 be (well) worth doing sth.（很值得做某事），主动形式表被动意义。',
    examTip: '陕西中考独有“双完形”结构，第一节语法完形专考非谓语、从句与固定搭配！',
  },
  {
    id: 'past-nat-jr-1',
    examBankId: 'national_prov',
    regionLabel: '全国省级统一中考精选',
    yearSource: '2024-2025 各省统考高频真题改编',
    stageBand: 'junior',
    skillTag: '单项选择',
    prompt: '— Excuse me, how long may I ______ this science magazine?\n— For two weeks. Remember to return it on time.',
    options: ['borrow', 'lend', 'keep', 'buy'],
    answerIndex: 2,
    explanation: 'how long 与 for two weeks 均表示一段时间，必须搭配延续性动词 keep，不能用瞬间动词 borrow。',
    examTip: '全国各省中考超经典必考点：for + 时间段必须把 borrow→keep、buy→have、leave→be away。',
  },
  {
    id: 'past-nat-jr-2',
    examBankId: 'national_prov',
    regionLabel: '全国省级统一中考精选',
    yearSource: '2024-2025 各省统考完形逻辑题',
    stageBand: 'junior',
    skillTag: '完形微题',
    prompt: 'The rain was pouring outside, ______ the football players still refused to leave the field until the last whistle.',
    options: ['so', 'or', 'but', 'because'],
    answerIndex: 2,
    explanation: '“外面大雨倾盆”与“球员们依然坚持到终场哨响”形成鲜明转折，故用连词 but。',
    examTip: '全国统考完形高频逻辑连词：先读前后半句语义方向（顺承/因果/转折），再选连词零失误。',
  },
  {
    id: 'past-nat-pr-1',
    examBankId: 'national_prov',
    regionLabel: '全国小学期末 / 小升初通用真题',
    yearSource: '2025 新课标小学高段期末真题改编',
    stageBand: 'primary',
    skillTag: '单项选择',
    prompt: 'My brother ______ to the science museum with his classmates last Saturday.',
    options: ['go', 'goes', 'went', 'is going'],
    answerIndex: 2,
    explanation: '时间状语 last Saturday 表示过去时间，动词 go 的过去式为不规则变化 went。',
    examTip: '小升初衔接核心关：熟练掌握常见不规则动词过去式（go-went / see-saw / buy-bought / take-took）。',
  },
  {
    id: 'past-nat-pr-2',
    examBankId: 'national_prov',
    regionLabel: '全国小学期末 / 小升初通用真题',
    yearSource: '2025 新课标小学高段情景应答改编',
    stageBand: 'primary',
    skillTag: '听说应答',
    prompt: '— How does your father usually go to work?\n— ______.',
    options: ['He is a doctor.', 'By subway.', 'At eight o’clock.', 'In a hospital.'],
    answerIndex: 1,
    explanation: 'How 询问交通方式，用 By + 交通工具（By subway）作答。',
    examTip: '小学听力与情景对话先抓首疑问词：How 问方式，When 问时间，Where 问地点，What 问职业/事物。',
  },
  {
    id: 'past-nat-sr-1',
    examBankId: 'national_prov',
    regionLabel: '新高考全国卷 I / II 精选',
    yearSource: '2024 新高考全国卷语法填空改编',
    stageBand: 'senior',
    skillTag: '语法填空',
    prompt: 'To protect wetland biodiversity, strict rules ______ (introduce) across the province over the past five years.',
    options: ['introduced', 'were introduced', 'have been introduced', 'have introduced'],
    answerIndex: 2,
    explanation: 'over the past five years 是现在完成时标志，且 rules 与 introduce 为被动关系，故填 have been introduced。',
    examTip: '新高考全国卷语法填空几乎每年必考“over/in the past + 一段时间”触发的现在完成时（常叠被动）！',
  },
  {
    id: 'past-nat-sr-2',
    examBankId: 'national_prov',
    regionLabel: '新高考全国卷 I / II 精选',
    yearSource: '2025 新高考全国卷阅读推理题风格',
    stageBand: 'senior',
    skillTag: '阅读推断',
    prompt: 'Why does the author mention the failure of early solar tiles in Paragraph 2?',
    options: [
      'To prove solar energy is unreliable.',
      'To highlight the breakthrough achieved by later engineers.',
      'To complain about high building costs.',
      'To introduce a new history textbook.',
    ],
    answerIndex: 1,
    explanation: '科技说明文先提早期方案的局限，通常是为了衬托后文新技术突破的价值与意义。',
    examTip: '新高考阅读“写作意图题”重点看例子前后句的转折词（However / Yet / Fortunately）引出的核心论点。',
  },
];

export function getLocalPastExamQuestions(
  matchedRegion: MatchedRegionCurriculum,
  grade: number
): LocalPastExamQuestion[] {
  const stageBand = getStageBand(grade);
  const bankId = matchedRegion.examBankId;
  const isBeijingBank = bankId.startsWith('bj_');

  const exactRegionAndStage = LOCAL_PAST_EXAM_BANK.filter(
    (q) =>
      q.stageBand === stageBand &&
      (q.examBankId === bankId || (isBeijingBank && q.examBankId.startsWith('bj_')))
  );

  const sameRegionAnyStage = LOCAL_PAST_EXAM_BANK.filter(
    (q) =>
      q.stageBand !== stageBand &&
      (q.examBankId === bankId || (isBeijingBank && q.examBankId.startsWith('bj_')))
  );

  const nationalSameStage = LOCAL_PAST_EXAM_BANK.filter(
    (q) => q.examBankId === 'national_prov' && q.stageBand === stageBand
  );

  const ordered: LocalPastExamQuestion[] = [];
  const seen = new Set<string>();
  const pushUnique = (list: LocalPastExamQuestion[]) => {
    for (const q of list) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        ordered.push(q);
      }
    }
  };

  pushUnique(exactRegionAndStage);
  if (ordered.length < 3) {
    pushUnique(nationalSameStage);
  }
  if (ordered.length < 3) {
    pushUnique(sameRegionAnyStage);
  }
  return ordered.slice(0, 6);
}
