import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

function OAuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const token = queryParams.get('token');

    if (token) {
      localStorage.setItem('authToken', token);
      
      import('../services/userService').then(({ getMyProfile }) => {
        getMyProfile()
          .then(user => {
            if (user.email) localStorage.setItem('userEmail', user.email);
            if (user.name) localStorage.setItem('userName', user.name);
            navigate('/dashboard', { replace: true });
          })
          .catch(err => {
            console.error('Failed to fetch profile during OAuth', err);
            navigate('/dashboard', { replace: true });
          });
      });
    } else {
      navigate('/login?error=oauth_failed', { replace: true });
    }
  }, [location, navigate]);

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
