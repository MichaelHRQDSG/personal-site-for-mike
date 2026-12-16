/**
 * 站点上“关于我”的全部结构化信息都在这里。
 * 博客写在 src/content/notes/，项目写在 src/content/projects/。
 * 每段双语文本写成 { en, zh }；只写一种语言时，另一种会回退到英文。
 */

export type L = { en: string; zh?: string };

export const profile = {
  name: { en: 'Renqiang He', zh: '和任强' },
  handle: 'MichaelHRQDSG',
  role: { en: 'AI algorithm engineer & researcher', zh: 'AI 算法工程师 · 研究者' },
  affiliation: { en: 'Malanshan Audio-Video Laboratory', zh: '马栏山音视频实验室' },
  email: 'hrqdsg@163.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/MichaelHRQDSG' },
    { label: 'arXiv', href: 'https://arxiv.org/abs/2409.11308' },
    // { label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=…' },
  ],
  abstract: {
    en: 'I build and study systems that listen, speak and see. At Malanshan Audio-Video Laboratory I train agent foundations for audio and video: private-domain knowledge, affective dialogue, and the data pipelines that keep generated media consistent. Before that, with CUHK-Shenzhen and Huawei, I led a study of synthetic spoken misinformation, which received the Best Student Paper award at IEEE SLT 2024.',
    zh: '我研究并构建能听、能说、能看的系统。目前在马栏山音视频实验室训练音视频智能体基座：私域知识、情感对话，以及让生成内容保持一致的数据管线。此前在香港中文大学（深圳）与华为的合作中负责合成语音虚假信息检测研究，相关论文获 IEEE SLT 2024 最佳学生论文。',
  },
  keywords: {
    en: ['agents', 'multimodal models', 'speech forensics', 'synthetic data', 'RLHF / DPO'],
    zh: ['智能体', '多模态模型', '语音取证', '合成数据', 'RLHF / DPO'],
  },
  // 页边“一览”小表
  glance: [
    { value: '10', label: { en: 'patent filings', zh: '项专利申请' } },
    { value: '2', label: { en: 'papers', zh: '篇论文' } },
    { value: '10k+', label: { en: 'stars on projects joined', zh: '参与项目累计 Star' } },
    { value: '5%', label: { en: 'top of major, B.Eng. & M.Eng.', zh: '本硕专业排名前' } },
  ],
  skills: 'Python · C++ · Java · Rust',
  tests: 'CET-6 448 · GRE V 135 + Q 166',
};

export type Publication = {
  id: string;
  title: L;
  authors?: string; // 例如 'R. He*, X. Y*, …'（可选）
  venue: L;
  year: number;
  badges?: L[];
  links?: { label: string; href: string }[];
  bibtex?: string;
};

export const publications: Publication[] = [
  {
    id: 'spmis',
    title: { en: 'SpMis: An Investigation of Synthetic Spoken Misinformation Detection' },
    venue: { en: 'IEEE Spoken Language Technology Workshop (SLT)', zh: 'IEEE 口语语言技术研讨会（SLT）' },
    year: 2024,
    badges: [
      { en: 'Best Student Paper', zh: '最佳学生论文' },
      { en: 'Equal contribution', zh: '共同一作' },
    ],
    links: [
      { label: 'arXiv', href: 'https://arxiv.org/abs/2409.11308' },
      { label: 'Dataset', href: 'https://huggingface.co/datasets/amphion/spmis' },
    ],
    // 引用信息请以 arXiv / IEEE Xplore 页面导出的为准
    bibtex: `@inproceedings{spmis2024,
  title     = {SpMis: An Investigation of Synthetic Spoken Misinformation Detection},
  booktitle = {IEEE Spoken Language Technology Workshop (SLT)},
  year      = {2024},
  note      = {arXiv:2409.11308}
}`,
  },
  {
    id: 'vi-reid',
    title: {
      en: 'A Single-Stage Unsupervised Visible-Infrared Person Re-Identification Method',
      zh: '一种单阶段无监督可见光-红外跨模态行人重识别方法',
    },
    venue: { en: 'Computer Science (CCF T2)', zh: '《计算机科学》（CCF T2）' },
    year: 2023,
    badges: [{ en: 'Student first author', zh: '学生一作' }],
  },
];

export type Stint = {
  id: string;
  kind: 'education' | 'research' | 'industry';
  start: string; // YYYY.MM
  end: string | null; // null = 至今
  title: L;
  org: L;
  detail?: L;
};

export const trajectory: Stint[] = [
  {
    id: 'malanshan',
    kind: 'industry',
    start: '2025.06',
    end: null,
    title: { en: 'AI Algorithm Engineer', zh: 'AI 算法工程师' },
    org: { en: 'Malanshan Audio-Video Laboratory', zh: '马栏山音视频实验室' },
    detail: { en: 'Agent foundations, affective interaction, data flow. Ten patent filings.', zh: '智能体基座、情感交互、数据流转。独立申请专利 10 项。' },
  },
  {
    id: 'cuhksz',
    kind: 'research',
    start: '2024.07',
    end: '2024.11',
    title: { en: 'Research Lead, Spoken Misinformation', zh: '研究组长 · 语音虚假信息检测' },
    org: { en: 'CUHK-Shenzhen × Huawei Singapore', zh: '香港中文大学（深圳）× 华为（新加坡）' },
    detail: { en: 'Proposed the task, built the TTS dataset and a three-stage detection pipeline; wrote the paper.', zh: '提出任务，用 TTS 构建数据集，搭建三阶段检测流程，并完成论文写作。' },
  },
  {
    id: 'forvia',
    kind: 'industry',
    start: '2024.03',
    end: '2024.07',
    title: { en: 'Algorithm Engineer', zh: '算法工程师' },
    org: { en: 'Tongji Psychology × Toyota × FORVIA', zh: '同济心理 × 丰田 × FORVIA' },
    detail: { en: 'Fine-tuned Qwen for a personality model; classifiers for psychological and intervention modes; text-to-video.', zh: '微调 Qwen 训练人格大模型；心理模式与干预模式分类；文生视频。' },
  },
  {
    id: 'nio',
    kind: 'industry',
    start: '2023.02',
    end: '2023.11',
    title: { en: 'Algorithm Engineer', zh: '算法工程师' },
    org: { en: 'NIO', zh: '蔚来汽车' },
    detail: { en: 'Requirement documents to test cases with LLaMA fine-tuning, multi-stage prompting and RAG.', zh: '基于 LLaMA 微调、多级 prompt 与 RAG，把需求文档生成测试用例。' },
  },
  {
    id: 'bit-meng',
    kind: 'education',
    start: '2022.09',
    end: '2025.06',
    title: { en: 'M.Eng., Computer Technology', zh: '计算机技术 · 硕士' },
    org: { en: 'Beijing Institute of Technology', zh: '北京理工大学' },
    detail: { en: 'GPA 85.7, top 5% of the major.', zh: 'GPA 85.7，专业前 5%。' },
  },
  {
    id: 'bit-beng',
    kind: 'education',
    start: '2018.09',
    end: '2022.06',
    title: { en: 'B.Eng., Software Engineering', zh: '软件工程 · 本科' },
    org: { en: 'Beijing Institute of Technology', zh: '北京理工大学' },
    detail: { en: 'Top 5% of the major.', zh: '专业前 5%。' },
  },
];

export const honours: { year?: number; text: L }[] = [
  { year: 2024, text: { en: 'Best Student Paper, IEEE SLT 2024 — SpMis', zh: 'IEEE SLT 2024 最佳学生论文 — SpMis' } },
  { text: { en: 'Award, WeBank FinTech Competition, Shenzhen — VocalGuard', zh: '深圳微众银行金融科技大赛获奖 — VocalGuard' } },
  { text: { en: 'Minority Scholarship and Excellent Scholarship, BIT', zh: '北京理工大学少数民族奖学金、优秀奖学金' } },
  { year: 2020, text: { en: 'Bronze Award, 15th Challenge Cup', zh: '第十五届“挑战杯”铜奖' } },
  { year: 2020, text: { en: 'Second Prize, Xindao Cup Yunnan sand-table competition', zh: '“新道杯”云南省沙盘比赛二等奖' } },
];

export const openSource = {
  text: {
    en: 'Contributor to OpenMMLab and Amphion; the projects together carry more than 10k stars.',
    zh: '参与 OpenMMLab 与 Amphion，相关项目累计超过 10k stars。',
  },
  links: [
    { label: 'OpenMMLab', href: 'https://github.com/open-mmlab' },
    { label: 'Amphion', href: 'https://github.com/open-mmlab/Amphion' },
  ],
};

// 生活照片：放在 public/images/plates/，-sm 为缩略图
export const plates: { file: string; caption: L; orientation: 'portrait' | 'landscape' }[] = [
  { file: 'ridge', caption: { en: 'On the ridge', zh: '山脊' }, orientation: 'portrait' },
  { file: 'highland', caption: { en: 'The highlands', zh: '高原' }, orientation: 'landscape' },
  { file: 'overlook', caption: { en: 'Over the valley', zh: '山谷' }, orientation: 'portrait' },
  { file: 'snow', caption: { en: 'Snow days', zh: '雪场' }, orientation: 'portrait' },
  { file: 'pasture', caption: { en: 'Open fields', zh: '草地' }, orientation: 'portrait' },
  { file: 'night', caption: { en: 'After dark', zh: '夜里' }, orientation: 'portrait' },
];
