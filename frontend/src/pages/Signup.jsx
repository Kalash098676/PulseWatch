import { Link, useLocation } from 'react-router';
import AuthForm from '../components/AuthForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const fields = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    hint: 'At least 8 characters.',
  },
];

export default function Signup() {
  const { signup } = useAuth();
  const location = useLocation();

  return (
    <AuthForm
      title="Create your account"
      subtitle="Start watching your websites in a minute."
      asideTitle="Know it's breaking before your users do."
      fields={fields}
      submitLabel="Create account"
      onSubmit={signup}
      footer={<>Already have an account? <Link to="/login" state={location.state}>Log in</Link></>}
    />
  );
}
