import { lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom'
import { I18nProvider } from '@/i18n'
import Layout from '@/components/Layout'
import HomePage from '@/pages/HomePage'
import SearchPage from '@/pages/SearchPage'
import LoginPage from '@/pages/LoginPage'
import RegisterPage from '@/pages/RegisterPage'
import ProfilePage from '@/pages/ProfilePage'
import InboxPage from '@/pages/InboxPage'
import AboutPage from '@/pages/AboutPage'
import NotFoundPage from '@/pages/NotFoundPage'
import RankingsPage from '@/pages/RankingsPage'
import PublicProfilePage from '@/pages/PublicProfilePage'
import AddSupervisorPage from '@/pages/AddSupervisorPage'
import TermsPage from '@/pages/TermsPage'
import MyReviewsPage from '@/pages/MyReviewsPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'

// These two routes bring in the chart library; the homepage doesn't use it.
const SupervisorPage = lazy(() => import('@/pages/SupervisorPage'))
const SchoolAnalyticsPage = lazy(() => import('@/pages/SchoolAnalyticsPage'))

function SupervisorRateRedirect() {
  const { id } = useParams<{ id: string }>()
  return <Navigate to={`/supervisor/${id}`} replace />
}

export default function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="supervisor/:id" element={<SupervisorPage />} />
            <Route path="supervisor/:id/rate" element={<SupervisorRateRedirect />} />
            <Route path="rankings" element={<RankingsPage />} />
            <Route path="school/:code/analytics" element={<SchoolAnalyticsPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="inbox" element={<InboxPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="users/:userId/profile" element={<PublicProfilePage />} />
            <Route path="add-supervisor" element={<AddSupervisorPage />} />
            <Route path="terms" element={<TermsPage />} />
            <Route path="my-reviews" element={<MyReviewsPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </I18nProvider>
  )
}
