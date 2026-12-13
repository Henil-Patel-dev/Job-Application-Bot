import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyProfile } from '../services/userService';

function OAuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    getMyProfile()
      .then((user) => {
        localStorage.setItem('isLoggedIn', 'true');
        if (user?.email) localStorage.setItem('userEmail', user.email);
        if (user?.name) localStorage.setItem('userName', user.name);
        navigate('/dashboard', { replace: true });
      })
      .catch(() => {
        localStorage.removeItem('isLoggedIn');
        navigate('/login?error=oauth_failed', { replace: true });
      });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Signing you in...</h2>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
      </div>
    </div>
  );
}

export default OAuthCallback;
