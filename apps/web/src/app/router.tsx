import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { areaOf, homeOf, useAuth, type Area } from '@/app/auth/AuthContext';
import { AppShell } from '@/app/shell/AppShell';
import { PageSkeleton } from '@/shared/ui';
import { LoginPage } from '@/domains/identity/pages/LoginPage';
import { TeacherDashboardPage } from '@/domains/reporting/pages/TeacherDashboard';
import { StudentHomePage } from '@/domains/reporting/pages/StudentHome';
import { RankPage } from '@/domains/reporting/pages/StudentProgress';
import { MessagesPage } from '@/domains/communication/pages/MessagesPage';
import { NotificationsPage } from '@/domains/communication/pages/NotificationsPage';
import { SettingsPage } from '@/domains/identity/pages/SettingsPage';
import { ForceChangePasswordPage } from '@/domains/identity/pages/ForceChangePasswordPage';
import { CoursePreviewPage } from '@/domains/catalog/pages/CoursePreviewPage';
import { StudentHomeworkPage, TeacherHomeworkPage } from '@/domains/assessment/pages/Homework';
import { StorePage } from '@/domains/billing/pages/StorePage';
import { ParentWeeklyPage } from '@/domains/reporting/pages/ParentWeekly';
import { CoursesPage } from '@/domains/catalog/pages/CoursesPage';
import { CourseDetailPage } from '@/domains/catalog/pages/CourseDetailPage';
import { CoursePlayerRedirect, PlayerPage, StudentCoursePage, StudentCoursesPage } from '@/domains/catalog/pages/StudentCourses';
import { StudentsPage } from '@/domains/people/pages/StudentsPage';
import { AttendancePage } from '@/domains/attendance/pages/AttendancePage';
import { LivePage } from '@/domains/live/pages/LivePage';
import { MeetingPage } from '@/domains/live/pages/MeetingPage';
import { ExamBuilderPage, ExamResultsPage, ExamsPage } from '@/domains/assessment/pages/TeacherExams';
import { AttemptPage, AttemptResultPage, StudentExamsPage } from '@/domains/assessment/pages/StudentExams';
import { MoneyPage } from '@/domains/billing/pages/MoneyPage';
import { CodesPage } from '@/domains/billing/pages/CodesPage';
import { WalletPage } from '@/domains/billing/pages/WalletPage';
import { ParentPaymentsPage } from '@/domains/billing/pages/ParentPaymentsPage';
import { PaymentResultPage, PayReturnRedirect, PaySandboxPage } from '@/domains/billing/pages/OnlinePayPages';

function Booting() {
  return <div id="app" dir="rtl" lang="ar"><main id="main"><div className="wrap"><PageSkeleton /></div></main></div>;
}

/** Role guard: only the signed-in role's area renders; anyone else is sent to their own home. */
function RequireArea({ area }: { area: Area }) {
  const { status, user } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <Booting />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (areaOf(user.role) !== area) return <Navigate to={homeOf(user)} replace />;
  return <AppShell />;
}

/** Forced first-login password change: only reachable while the flag is set. */
function ChangePasswordRoute() {
  const { status, user } = useAuth();
  if (status === 'loading') return <Booting />;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to={homeOf(user)} replace />;
  return <ForceChangePasswordPage />;
}

function LoginRoute() {
  const { status, user } = useAuth();
  if (status === 'loading') return <Booting />;
  if (user) return <Navigate to={homeOf(user)} replace />;
  return <LoginPage />;
}
function Home() {
  const { status, user } = useAuth();
  if (status === 'loading') return <Booting />;
  return <Navigate to={user ? homeOf(user) : '/login'} replace />;
}
function ParentHome() {
  const { user } = useAuth();
  return <Navigate to={user ? homeOf(user) : '/login'} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />
      <Route path="/change-password" element={<ChangePasswordRoute />} />
      <Route path="/pay/return" element={<PayReturnRedirect />} />
      <Route path="/pay/sandbox" element={<PaySandboxPage />} />
      <Route path="/t" element={<RequireArea area="t" />}>
        <Route index element={<TeacherDashboardPage />} />
        <Route path="courses" element={<CoursesPage />} />
        <Route path="courses/:id" element={<CourseDetailPage />} />
        <Route path="courses/:id/preview" element={<CoursePreviewPage />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="live" element={<LivePage />} />
        <Route path="live/:id/meeting" element={<MeetingPage />} />
        <Route path="exams" element={<ExamsPage />} />
        <Route path="exams/new" element={<ExamBuilderPage />} />
        <Route path="exams/:id/edit" element={<ExamBuilderPage />} />
        <Route path="exams/:id/results" element={<ExamResultsPage />} />
        <Route path="homework" element={<TeacherHomeworkPage />} />
        <Route path="money" element={<MoneyPage />} />
        <Route path="codes" element={<CodesPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="/s" element={<RequireArea area="s" />}>
        <Route index element={<StudentHomePage />} />
        <Route path="courses" element={<StudentCoursesPage />} />
        <Route path="courses/:id" element={<StudentCoursePage />} />
        <Route path="courses/:id/player" element={<CoursePlayerRedirect />} />
        <Route path="lessons/:lessonId" element={<PlayerPage />} />
        <Route path="store" element={<StorePage />} />
        <Route path="exams" element={<StudentExamsPage />} />
        <Route path="exams/:id/attempt" element={<AttemptPage />} />
        <Route path="exams/:id/result" element={<AttemptResultPage />} />
        <Route path="homework" element={<StudentHomeworkPage />} />
        <Route path="rank" element={<RankPage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="payment-result" element={<PaymentResultPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="/p" element={<RequireArea area="p" />}>
        <Route index element={<ParentHome />} />
        <Route path="report" element={<ParentHome />} />
        <Route path="report/:childId" element={<ParentWeeklyPage />} />
        <Route path="payments" element={<ParentPaymentsPage />} />
        <Route path="payment-result" element={<PaymentResultPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}

