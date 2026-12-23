import { Navigate, Route, Routes } from 'react-router';
import Backdrop from './components/Backdrop.jsx';
import Navbar from './components/Navbar.jsx';
import PageTransition from './components/PageTransition.jsx';
import { GuestRoute, ProtectedRoute } from './components/RouteGuards.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import MonitorDetails from './pages/MonitorDetails.jsx';
import NotFound from './pages/NotFound.jsx';
import PublicStatus from './pages/PublicStatus.jsx';
import Signup from './pages/Signup.jsx';
import Simulator from './pages/Simulator.jsx';

export default function App() {
  return (
    <>
      <Backdrop />
      <Navbar />
      <PageTransition>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/simulator" element={<Simulator />} />
          <Route path="/demo" element={<Navigate to="/simulator" replace />} />
          <Route path="/status/:slug" element={<PublicStatus />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/monitors/:id" element={<MonitorDetails />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </PageTransition>
    </>
  );
}
