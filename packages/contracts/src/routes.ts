/**
 * HTTP API map (base: /api/v1). Single source of truth shared by api controllers and the web client.
 * Roles: T = OWNER/ASSISTANT, S = STUDENT, P = PARENT. All routes except auth are tenant-scoped via the JWT.
 */
export const API_ROUTES = {
  // identity
  login: 'POST /auth/login',            // LoginRequest → AuthResponse
  demoLogin: 'POST /auth/demo',         // DemoLoginRequest → AuthResponse (dev only)
  refresh: 'POST /auth/refresh',        // (cookie) → AuthResponse
  logout: 'POST /auth/logout',
  me: 'GET /auth/me',                   // → SessionUser
  // catalog (T write, S read own enrollments)
  listCourses: 'GET /courses',          // → CourseSummary[]
  createCourse: 'POST /courses',        // CreateCourseRequest → CourseDetail
  getCourse: 'GET /courses/:id',        // → CourseDetail
  updateCourse: 'PATCH /courses/:id',
  publishCourse: 'POST /courses/:id/publish',
  createChapter: 'POST /courses/:id/chapters',     // CreateChapterRequest → Chapter
  createLesson: 'POST /chapters/:id/lessons',      // CreateLessonRequest → Lesson
  // people & attendance (T)
  listStudents: 'GET /students',        // StudentsQuery → Page<StudentRow>
  getStudent: 'GET /students/:id',      // → StudentProfile
  createStudent: 'POST /students',      // CreateStudentRequest → StudentRow
  listCenters: 'GET /centers',          // → Center[]
  listGroups: 'GET /groups',            // → Group[]
  scanAttendance: 'POST /attendance/scan', // ScanAttendanceRequest → { studentName, present }
  // live (T; S can list upcoming)
  listLive: 'GET /live-sessions',       // → LiveSession[]
  scheduleLive: 'POST /live-sessions',  // ScheduleLiveRequest → LiveSession
  startLive: 'POST /live-sessions/:id/start',
  endLive: 'POST /live-sessions/:id/end',          // → Recording (PROCESSING)
  listRecordings: 'GET /recordings',               // → Recording[]
  attachRecording: 'POST /recordings/:id/attach',  // AttachRecordingRequest → Lesson
  // assessment
  listExams: 'GET /exams',              // → ExamSummary[]
  createExam: 'POST /exams',            // CreateExamRequest → ExamSummary (T)
  questionBank: 'GET /questions',       // → TeacherQuestion[] (T)
  examResults: 'GET /exams/:id/results',           // → ExamResults (T)
  startAttempt: 'POST /exams/:id/attempts',        // → AttemptStart (S)
  submitAttempt: 'POST /attempts/:id/submit',      // SubmitAttemptRequest → AttemptResult (S)
  // billing
  listPayments: 'GET /payments',        // PaymentsQuery → Page<Payment> (T)
  recordPayment: 'POST /payments',      // RecordPaymentRequest → Payment (T)
  billingSummary: 'GET /billing/summary',          // → BillingSummary (T)
  listCodeBatches: 'GET /codes/batches',           // → CodeBatch[] (T)
  createCodeBatch: 'POST /codes/batches',          // CreateCodeBatchRequest → CodeBatch (T)
  wallet: 'GET /wallet',                // → Wallet (S)
  redeemCode: 'POST /wallet/redeem',    // RedeemCodeRequest → Wallet (S)
  payDue: 'POST /dues/:id/pay',         // { method } → Payment (P)
  // reporting
  teacherDashboard: 'GET /reports/teacher-dashboard', // → TeacherDashboard (T)
  studentHome: 'GET /reports/student-home',           // → StudentHome (S)
  parentWeekly: 'GET /reports/parent-weekly/:childId', // → ParentWeekly (P)
} as const;
