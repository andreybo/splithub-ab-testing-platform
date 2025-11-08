import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from "/axiosConfig";

const SuccessPage = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const session_id = params.get('session_id');

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const response = await axios.get(`https://go.splithub.io/checkout-session?session_id=${session_id}`);
        console.log('Checkout session details:', response.data);
        // Optionally, update your state or context with the session data
      } catch (error) {
        console.error('Error fetching checkout session:', error);
      }
    };

    if (session_id) {
      fetchSession();
    }
  }, [session_id]);

  return (
    <div>
      <h1>Payment Successful!</h1>
      <p>Thank you for your purchase. Your impressions have been added to your account.</p>
    </div>
  );
};

export default SuccessPage;
