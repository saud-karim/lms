/** Static demo content for prisma/seed.ts (Arabic chemistry, ثانوية عامة). */

export const FIRST_NAMES = [
  'أحمد', 'محمد', 'يوسف', 'عمر', 'علي', 'كريم', 'مصطفى', 'زياد', 'آدم', 'حمزة', 'مازن', 'سيف', 'ياسين', 'عبدالرحمن', 'إبراهيم',
  'مريم', 'نور', 'سارة', 'فرح', 'جنى', 'هنا', 'ملك', 'رحمة', 'آية', 'سلمى', 'ندى', 'روان', 'ليلى', 'حبيبة', 'منة',
];
export const LAST_NAMES = [
  'حسن', 'محمود', 'السيد', 'عبدالله', 'إبراهيم', 'مصطفى', 'عادل', 'سمير', 'فتحي', 'شريف', 'جمال', 'رمضان', 'الشافعي', 'منصور', 'عثمان', 'نبيل',
];

export interface SeedQuestion { course: 0 | 1 | 2 | 3; chapter: string; text: string; choices: string[]; correct: number; difficulty: 'EASY' | 'MEDIUM' | 'HARD' }

export const QUESTIONS: SeedQuestion[] = [
  // 0 — الكيمياء العضوية
  { course: 0, chapter: 'الهيدروكربونات', text: 'الصيغة العامة للألكانات هي:', choices: ['CnH2n', 'CnH2n+2', 'CnH2n-2', 'CnHn'], correct: 1, difficulty: 'EASY' },
  { course: 0, chapter: 'الهيدروكربونات', text: 'أبسط الألكينات هو:', choices: ['الميثان', 'الإيثين', 'الإيثاين', 'البروبان'], correct: 1, difficulty: 'EASY' },
  { course: 0, chapter: 'الهيدروكربونات', text: 'نوع التهجين في ذرة الكربون في الإيثاين:', choices: ['sp³', 'sp²', 'sp', 'dsp²'], correct: 2, difficulty: 'MEDIUM' },
  { course: 0, chapter: 'الهيدروكربونات', text: 'إضافة HBr إلى البروبين تتبع قاعدة:', choices: ['ماركونيكوف', 'هوند', 'باولي', 'لوشاتيليه'], correct: 0, difficulty: 'MEDIUM' },
  { course: 0, chapter: 'الهيدروكربونات الأروماتية', text: 'عدد إلكترونات π في حلقة البنزين C₆H₆:', choices: ['3', '4', '6', '12'], correct: 2, difficulty: 'EASY' },
  { course: 0, chapter: 'الهيدروكربونات الأروماتية', text: 'تفاعل البنزين المميز هو تفاعل:', choices: ['الإضافة', 'الاستبدال', 'الحذف', 'البلمرة'], correct: 1, difficulty: 'MEDIUM' },
  { course: 0, chapter: 'الكحولات والفينولات', text: 'الكحول الذي لا يتأكسد بثاني كرومات البوتاسيوم المحمضة هو الكحول:', choices: ['الأولي', 'الثانوي', 'الثالثي', 'الميثيلي'], correct: 2, difficulty: 'HARD' },
  { course: 0, chapter: 'الكحولات والفينولات', text: 'الإيثانول يتفاعل مع الصوديوم ويتصاعد غاز:', choices: ['الأكسجين', 'الهيدروجين', 'ثاني أكسيد الكربون', 'الإيثين'], correct: 1, difficulty: 'EASY' },
  { course: 0, chapter: 'الأحماض الكربوكسيلية', text: 'تفاعل الحمض الكربوكسيلي مع الكحول ينتج:', choices: ['إيثر', 'ألدهيد', 'إستر', 'كيتون'], correct: 2, difficulty: 'EASY' },
  { course: 0, chapter: 'الأحماض الكربوكسيلية', text: 'المجموعة الوظيفية في الأحماض الكربوكسيلية:', choices: ['-OH', '-CHO', '-COOH', '-CO-'], correct: 2, difficulty: 'EASY' },
  // 1 — الكيمياء الكهربية
  { course: 1, chapter: 'الخلايا الجلفانية', text: 'في خلية دانيال يحدث التأكسد عند:', choices: ['قطب النحاس', 'قطب الخارصين Zn', 'القنطرة الملحية', 'المحلول'], correct: 1, difficulty: 'EASY' },
  { course: 1, chapter: 'الخلايا الجلفانية', text: 'وظيفة القنطرة الملحية:', choices: ['توصيل الإلكترونات', 'معادلة الشحنات في نصفي الخلية', 'زيادة الجهد', 'منع التفاعل'], correct: 1, difficulty: 'MEDIUM' },
  { course: 1, chapter: 'الخلايا الجلفانية', text: 'الآنود في الخلية الجلفانية يكون:', choices: ['موجب', 'سالب', 'متعادل', 'متغير'], correct: 1, difficulty: 'MEDIUM' },
  { course: 1, chapter: 'جهود الأقطاب', text: 'جهد الاختزال القياسي لقطب الهيدروجين يساوي:', choices: ['1 فولت', 'صفر', '-0.76 فولت', '0.34 فولت'], correct: 1, difficulty: 'EASY' },
  { course: 1, chapter: 'جهود الأقطاب', text: 'كلما زاد جهد الاختزال للعنصر كان:', choices: ['عاملًا مختزلًا قويًا', 'عاملًا مؤكسدًا قويًا', 'أكثر نشاطًا', 'فلزًا قلويًا'], correct: 1, difficulty: 'HARD' },
  { course: 1, chapter: 'جهود الأقطاب', text: 'emf لخلية Zn/Cu إذا كان E°Zn²⁺/Zn = -0.76 و E°Cu²⁺/Cu = 0.34:', choices: ['0.42 V', '1.10 V', '-1.10 V', '0.76 V'], correct: 1, difficulty: 'MEDIUM' },
  { course: 1, chapter: 'التحليل الكهربي', text: 'عند التحليل الكهربي لمحلول CuSO₄ يترسب النحاس عند:', choices: ['الآنود', 'الكاثود', 'القطبين', 'لا يترسب'], correct: 1, difficulty: 'EASY' },
  { course: 1, chapter: 'التحليل الكهربي', text: 'الفاراداي يساوي تقريبًا:', choices: ['96500 كولوم', '9650 كولوم', '6.02×10²³ كولوم', '1 كولوم'], correct: 0, difficulty: 'EASY' },
  { course: 1, chapter: 'التحليل الكهربي', text: 'كمية الكهرباء اللازمة لترسيب 1 مول من Al³⁺:', choices: ['1 فاراداي', '2 فاراداي', '3 فاراداي', '6 فاراداي'], correct: 2, difficulty: 'MEDIUM' },
  { course: 1, chapter: 'التحليل الكهربي', text: 'تُستخدم بطارية الرصاص الحامضية في:', choices: ['الساعات', 'السيارات', 'السماعات', 'الآلات الحاسبة'], correct: 1, difficulty: 'EASY' },
  // 2 — الكيمياء التحليلية
  { course: 2, chapter: 'التحليل الوصفي', text: 'الكاشف المستخدم للكشف عن أيون الكبريتات:', choices: ['كلوريد الباريوم', 'نترات الفضة', 'هيدروكسيد الصوديوم', 'حمض الهيدروكلوريك'], correct: 0, difficulty: 'MEDIUM' },
  { course: 2, chapter: 'التحليل الوصفي', text: 'راسب أبيض يتكون عند إضافة نترات الفضة إلى محلول:', choices: ['كلوريد الصوديوم', 'كبريتات الصوديوم', 'نترات البوتاسيوم', 'كربونات الصوديوم فقط'], correct: 0, difficulty: 'EASY' },
  { course: 2, chapter: 'التحليل الوصفي', text: 'لون لهب أيون الصوديوم:', choices: ['أحمر', 'بنفسجي', 'أصفر ذهبي', 'أخضر'], correct: 2, difficulty: 'EASY' },
  { course: 2, chapter: 'التحليل الكمي', text: 'محلول قيمة pH له = 3 يكون:', choices: ['قاعديًا', 'حمضيًا', 'متعادلًا', 'مترددًا'], correct: 1, difficulty: 'EASY' },
  { course: 2, chapter: 'التحليل الكمي', text: 'قيمة pH لمحلول تركيز أيون الهيدروجين فيه 10⁻⁵ مولار:', choices: ['5', '9', '10', '0.5'], correct: 0, difficulty: 'MEDIUM' },
  { course: 2, chapter: 'التحليل الكمي', text: 'الدليل المناسب لمعايرة حمض قوي مع قاعدة قوية:', choices: ['الفينولفثالين', 'عباد الشمس فقط', 'الميثيل البرتقالي فقط', 'أي دليل'], correct: 3, difficulty: 'HARD' },
  { course: 2, chapter: 'التحليل الكمي', text: 'عدد مولات NaOH في 250 مل من محلول 0.2 مولار:', choices: ['0.05 مول', '0.5 مول', '50 مول', '0.02 مول'], correct: 0, difficulty: 'MEDIUM' },
  { course: 2, chapter: 'التحليل الكمي', text: 'نقطة التعادل في المعايرة هي النقطة التي:', choices: ['يتغير عندها لون الدليل', 'تتكافأ عندها مولات الحمض والقاعدة', 'يبدأ عندها التفاعل', 'يتكون عندها راسب'], correct: 1, difficulty: 'MEDIUM' },
  { course: 2, chapter: 'التحليل الوزني', text: 'في التحليل الوزني يُجفف الراسب حتى:', choices: ['يتغير لونه', 'ثبات الكتلة', 'يذوب', 'يتبخر'], correct: 1, difficulty: 'EASY' },
  { course: 2, chapter: 'التحليل الوزني', text: 'النسبة المئوية للكلور في NaCl تقريبًا (Na=23, Cl=35.5):', choices: ['39.3%', '60.7%', '50%', '35.5%'], correct: 1, difficulty: 'HARD' },
  // 3 — الاتزان الكيميائي
  { course: 3, chapter: 'الاتزان الكيميائي', text: 'ثابت الاتزان Kc يتأثر فقط بتغير:', choices: ['التركيز', 'الضغط', 'درجة الحرارة', 'العامل الحفاز'], correct: 2, difficulty: 'MEDIUM' },
  { course: 3, chapter: 'الاتزان الكيميائي', text: 'العامل الحفاز في التفاعل المتزن:', choices: ['يزيد Kc', 'يقلل Kc', 'يسرع الوصول للاتزان', 'يزيح الاتزان للأمام'], correct: 2, difficulty: 'EASY' },
  { course: 3, chapter: 'الاتزان الكيميائي', text: 'زيادة الضغط على تفاعل N₂ + 3H₂ ⇌ 2NH₃ تزيح الاتزان نحو:', choices: ['المتفاعلات', 'النواتج', 'لا يتأثر', 'يتوقف التفاعل'], correct: 1, difficulty: 'MEDIUM' },
  { course: 3, chapter: 'الاتزان الكيميائي', text: 'إذا كانت قيمة Kc كبيرة جدًا فإن:', choices: ['التفاعل لا يحدث', 'التفاعل يكاد يكون تامًا', 'المتفاعلات أكثر من النواتج', 'التفاعل بطيء'], correct: 1, difficulty: 'MEDIUM' },
  { course: 3, chapter: 'الاتزان الكيميائي', text: 'قاعدة لوشاتيليه تتعلق بـ:', choices: ['سرعة التفاعل', 'اتجاه إزاحة الاتزان', 'التوزيع الإلكتروني', 'قانون الغازات'], correct: 1, difficulty: 'EASY' },
  { course: 3, chapter: 'الاتزان الأيوني', text: 'الحاصل الأيوني للماء Kw عند 25°م يساوي:', choices: ['10⁻⁷', '10⁻¹⁴', '10⁷', '14'], correct: 1, difficulty: 'EASY' },
  { course: 3, chapter: 'الاتزان الأيوني', text: 'المحلول المنظم يقاوم التغير في:', choices: ['اللون', 'درجة الحرارة', 'قيمة pH', 'الكثافة'], correct: 2, difficulty: 'EASY' },
  { course: 3, chapter: 'الاتزان الأيوني', text: 'تحلل ملح كربونات الصوديوم في الماء يعطي محلولًا:', choices: ['حمضيًا', 'قاعديًا', 'متعادلًا', 'مترددًا'], correct: 1, difficulty: 'HARD' },
  { course: 3, chapter: 'الاتزان الأيوني', text: 'كلما زادت قيمة Ka للحمض كان:', choices: ['أضعف', 'أقوى', 'أقل تأينًا', 'غير متأين'], correct: 1, difficulty: 'MEDIUM' },
  { course: 3, chapter: 'الاتزان الأيوني', text: 'حاصل الإذابة Ksp يستخدم مع الأملاح:', choices: ['تامة الذوبان', 'شحيحة الذوبان', 'الحمضية فقط', 'العضوية'], correct: 1, difficulty: 'MEDIUM' },
];

export interface SeedCourse {
  title: string; symbol: string; color: string; description: string; pricePiastres: number; billing: 'MONTHLY' | 'ONE_TIME';
  state: 'DRAFT' | 'PUBLISHED'; rating: number | null; chapters: { title: string; lessons: string[] }[];
}

export const COURSES: SeedCourse[] = [
  {
    title: 'الكيمياء العضوية', symbol: 'C₆H₆', color: '#2238C9', pricePiastres: 25000, billing: 'MONTHLY', state: 'PUBLISHED', rating: 4.8,
    description: 'شرح كامل للباب الخامس: الهيدروكربونات، المركبات الأروماتية، الكحولات والأحماض مع حل امتحانات السنين السابقة.',
    chapters: [
      { title: 'الهيدروكربونات', lessons: ['مقدمة في الكيمياء العضوية', 'الألكانات وتسميتها', 'الألكينات وتفاعلات الإضافة', 'الألكاينات'] },
      { title: 'الهيدروكربونات الأروماتية', lessons: ['تركيب البنزين', 'تفاعلات الاستبدال', 'مشتقات البنزين'] },
      { title: 'الكحولات والفينولات', lessons: ['تصنيف الكحولات', 'أكسدة الكحولات', 'الفينول'] },
      { title: 'الأحماض الكربوكسيلية والإسترات', lessons: ['الأحماض الكربوكسيلية', 'الأسترة والتحلل', 'مراجعة الباب'] },
    ],
  },
  {
    title: 'الكيمياء الكهربية', symbol: 'Zn²⁺', color: '#0F9D7A', pricePiastres: 25000, billing: 'MONTHLY', state: 'PUBLISHED', rating: 4.7,
    description: 'الخلايا الجلفانية والإلكتروليتية، جهود الأقطاب، قوانين فاراداي والبطاريات.',
    chapters: [
      { title: 'الخلايا الجلفانية', lessons: ['تفاعلات الأكسدة والاختزال', 'خلية دانيال', 'القنطرة الملحية'] },
      { title: 'جهود الأقطاب', lessons: ['قطب الهيدروجين القياسي', 'السلسلة الكهروكيميائية', 'حساب emf'] },
      { title: 'التحليل الكهربي', lessons: ['قوانين فاراداي', 'الطلاء الكهربي', 'البطاريات والتآكل'] },
    ],
  },
  {
    title: 'الكيمياء التحليلية', symbol: 'pH', color: '#D97706', pricePiastres: 20000, billing: 'MONTHLY', state: 'PUBLISHED', rating: 4.6,
    description: 'التحليل الوصفي والكمي: الكشف عن الشقوق، المعايرة، الـ pH والتحليل الوزني.',
    chapters: [
      { title: 'التحليل الوصفي', lessons: ['الكشف عن الشقوق الحامضية', 'الكشف عن الشقوق القاعدية'] },
      { title: 'التحليل الكمي', lessons: ['المعايرة', 'حسابات المولارية', 'الأس الهيدروجيني pH'] },
      { title: 'التحليل الوزني', lessons: ['الترسيب والتطاير', 'مسائل التحليل الوزني'] },
    ],
  },
  {
    title: 'الاتزان الكيميائي', symbol: 'Kc', color: '#7C3AED', pricePiastres: 30000, billing: 'ONE_TIME', state: 'DRAFT', rating: null,
    description: 'كورس جديد قيد الإعداد: سرعة التفاعل، ثابت الاتزان Kc وقاعدة لوشاتيليه والاتزان الأيوني.',
    chapters: [
      { title: 'الاتزان الكيميائي', lessons: ['سرعة التفاعل', 'ثابت الاتزان Kc', 'قاعدة لوشاتيليه'] },
      { title: 'الاتزان الأيوني', lessons: ['تأين الأحماض والقواعد', 'المحاليل المنظمة'] },
    ],
  },
];

export const CENTERS = [
  { name: 'المعادي', address: 'سنتر النخبة — شارع 9، المعادي', isOnline: false },
  { name: 'مدينة نصر', address: 'سنتر التفوق — عباس العقاد، مدينة نصر', isOnline: false },
  { name: 'الدقي', address: 'سنتر الأوائل — شارع التحرير، الدقي', isOnline: false },
  { name: 'حلوان', address: 'سنتر المستقبل — شارع منصور، حلوان', isOnline: false },
  { name: 'أونلاين', address: 'بث مباشر على المنصة', isOnline: true },
];
