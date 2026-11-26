/**
 * HTTP API map (base: /api/v1). Single source of truth shared by api controllers and the web client.
 * Roles: T = OWNER/ASSISTANT, S = STUDENT, P = PARENT. All routes except auth are tenant-scoped via the JWT.
 */
export const API_ROUTES = {
  // identity
  login: 'POST /auth/login',            // LoginRequest → AuthResponse
  demoLogin: 'POST /auth/demo',         // DemoLoginRequest → AuthResponse (dev only)
  refresh: 'POST /auth/refresh',        // (cookie | X-Client: mobile + RefreshTokenRequest) → AuthResponse | MobileAuthResponse
  logout: 'POST /auth/logout',
  me: 'GET /auth/me',                   // → SessionUser
  changePassword: 'POST /auth/change-password', // ChangePasswordRequest → 204 (any role)
  // catalog (T write, S read own enrollments)
  listCourses: 'GET /courses',          // → CourseSummary[]
  createCourse: 'POST /courses',        // CreateCourseRequest → CourseDetail
  getCourse: 'GET /courses/:id',        // → CourseDetail
  updateCourse: 'PATCH /courses/:id',
  publishCourse: 'POST /courses/:id/publish',
  createChapter: 'POST /courses/:id/chapters',     // CreateChapterRequest → Chapter
  createLesson: 'POST /chapters/:id/lessons',      // CreateLessonRequest → Lesson
  // lesson player (S, enrolled)
  getLesson: 'GET /lessons/:id',                   // → LessonPlayer
  lessonProgress: 'POST /lessons/:id/progress',    // LessonProgressRequest → LessonProgressState
  // people & attendance (T)
  listStudents: 'GET /students',        // StudentsQuery → Page<StudentRow>
  getStudent: 'GET /students/:id',      // → StudentProfile
  createStudent: 'POST /students',      // CreateStudentRequest → CreateStudentResponse
  listCenters: 'GET /centers',          // → Center[]
  listGroups: 'GET /groups',            // → Group[]
  scanAttendance: 'POST /attendance/scan', // ScanAttendanceRequest → ScanAttendanceResponse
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
  // homework (assessment)
  listHomework: 'GET /homework',                   // → TeacherHomework[] (T)
  createHomework: 'POST /homework',                // CreateHomeworkRequest → TeacherHomework (T)
  myHomework: 'GET /homework/mine',                // → StudentHomework[] (S)
  submitHomework: 'POST /homework/:id/submit',     // SubmitHomeworkRequest → StudentHomework (S)
  // billing
  listPayments: 'GET /payments',        // PaymentsQuery → Page<Payment> (T)
  recordPayment: 'POST /payments',      // RecordPaymentRequest → Payment (T)
  billingSummary: 'GET /billing/summary',          // → BillingSummary (T)
  listCodeBatches: 'GET /codes/batches',           // → CodeBatch[] (T)
  createCodeBatch: 'POST /codes/batches',          // CreateCodeBatchRequest → CodeBatch (T)
  wallet: 'GET /wallet',                // → Wallet (S)
  redeemCode: 'POST /wallet/redeem',    // RedeemCodeRequest → Wallet (S)
  payDue: 'POST /dues/:id/pay',         // PayDueRequest → Payment (P)
  store: 'GET /store',                  // → Store (S)
  buyCourse: 'POST /store/:courseId/buy', // → PurchaseResult (S; wallet debit + enrollment, idempotent)
  // online payments (Paymob in test/live mode, FakeGateway when PAYMOB_SECRET_KEY is unset)
  startDueCheckout: 'POST /dues/:id/checkout',          // StartDueCheckoutRequest → CheckoutStart (P)
  startTopupCheckout: 'POST /wallet/topup/checkout',    // StartTopupRequest → CheckoutStart (S)
  paymentIntentStatus: 'GET /payments/online/:id',      // → PaymentIntentStatus (S/P; only the payer)
  paymobWebhook: 'POST /payments/paymob/webhook',       // Paymob transaction-processed callback, ?hmac= (public)
  sandboxCallback: 'POST /payments/sandbox/:id',        // SandboxCompleteRequest → SandboxCallback (public; fake gateway only)
  // communication (T/S/P; S and P only see their own threads)
  listConversations: 'GET /conversations',             // → ConversationSummary[]
  messageRecipients: 'GET /conversations/recipients', // ?search= → MessageRecipient[] (T; students + parents, max 20)
  startConversation: 'POST /conversations',            // StartConversationRequest → ConversationThread
  getConversation: 'GET /conversations/:id/messages',  // → ConversationThread (marks it read)
  sendMessage: 'POST /conversations/:id/messages',     // SendMessageRequest → ChatMessage
  listNotifications: 'GET /notifications',             // → NotificationList (mine)
  readNotification: 'POST /notifications/:id/read',    // → 204
  readAllNotifications: 'POST /notifications/read-all', // → 204
  // reporting
  teacherDashboard: 'GET /reports/teacher-dashboard', // → TeacherDashboard (T)
  studentHome: 'GET /reports/student-home',           // → StudentHome (S)
  parentWeekly: 'GET /reports/parent-weekly/:childId', // → ParentWeekly (P)
  leaderboard: 'GET /reports/leaderboard',            // → Leaderboard (S)
  // ── launch gaps ── list routes (courses, exams, questions, homework, conversations, recordings) accept ?page&pageSize (ListQuery) and send X-Total-Count
  forgotPassword: 'POST /auth/password/forgot',       // ForgotPasswordRequest → 204 always (public, throttled)
  resetPassword: 'POST /auth/password/reset',         // ResetPasswordRequest → 204 (public, throttled; revokes all sessions)
  archiveCourse: 'POST /courses/:id/archive',         // → CourseDetail (T)
  unarchiveCourse: 'POST /courses/:id/unarchive',     // → CourseDetail (T)
  deleteCourse: 'DELETE /courses/:id',                // → 204 (T; 409 COURSE_HAS_ENROLLMENTS → archive instead)
  reorderChapters: 'POST /courses/:id/chapters/reorder', // ReorderRequest → Chapter[] (T)
  updateChapter: 'PATCH /chapters/:id',               // UpdateChapterRequest → Chapter (T)
  deleteChapter: 'DELETE /chapters/:id',              // → 204 (T)
  reorderLessons: 'POST /chapters/:id/lessons/reorder', // ReorderRequest → Lesson[] (T)
  updateLesson: 'PATCH /lessons/:id',                 // UpdateLessonRequest → Lesson (T)
  deleteLesson: 'DELETE /lessons/:id',                // → 204 (T)
  updateStudent: 'PATCH /students/:id',               // UpdateStudentRequest → 204 (T)
  deactivateStudent: 'POST /students/:id/deactivate', // → 204 (T)
  reactivateStudent: 'POST /students/:id/reactivate', // → 204 (T)
  linkParent: 'POST /students/:id/parents',           // LinkParentRequest → LinkParentResponse (T)
  unlinkParent: 'DELETE /students/:id/parents/:parentId', // → 204 (T)
  createCenter: 'POST /centers',                      // CenterRequest → Center (T)
  updateCenter: 'PATCH /centers/:id',                 // UpdateCenterRequest → Center (T)
  createGroup: 'POST /groups',                        // GroupRequest → Group (T)
  updateGroup: 'PATCH /groups/:id',                   // UpdateGroupRequest → Group (T)
  attendanceRoster: 'GET /attendance',                // AttendanceQuery → AttendanceRosterRow[] (T)
  setAttendance: 'PUT /attendance',                   // SetAttendanceRequest → AttendanceRosterRow (T; manual set/edit)
  getExam: 'GET /exams/:id',                          // → ExamDetail (T)
  updateExam: 'PATCH /exams/:id',                     // UpdateExamRequest → ExamSummary (T; 409 EXAM_HAS_ATTEMPTS for questionIds)
  publishExam: 'POST /exams/:id/publish',             // → ExamSummary (T)
  createQuestion: 'POST /questions',                  // QuestionRequest → TeacherQuestion (T)
  updateQuestion: 'PATCH /questions/:id',             // QuestionRequest → TeacherQuestion (T)
  deleteQuestion: 'DELETE /questions/:id',            // → 204 (T; 409 QUESTION_IN_USE)
  cancelLive: 'POST /live-sessions/:id/cancel',       // → LiveSession (T; notifies invited students)
  rescheduleLive: 'POST /live-sessions/:id/reschedule', // RescheduleLiveRequest → LiveSession (T; notifies invited students)
  auditLog: 'GET /audit',                             // PageQuery → Page<AuditEntry> (OWNER)
} as const;
