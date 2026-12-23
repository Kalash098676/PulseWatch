import { Link, useLocation } from 'react-router';
import AuthForm from '../components/AuthForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const fields = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

export default function Login() {
  const { login } = useAuth();
  const location = useLocation();

  return (
    <AuthForm
      title="Welcome back"
      subtitle="Log in to see how your sites are doing."
      asideTitle="See what changed since your last visit."
      fields={fields}
      submitLabel="Log in"
      onSubmit={login}
      footer={<>New here? <Link to="/signup" state={location.state}>Create an account</Link></>}
    />
  );
}
