import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from "/axiosConfig";

const BuyImpressions = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const project_id = params.get('project_id');
  const impressions = params.get('impressions');

  useEffect(() => {
    const createCheckoutSession = async () => {
      try {
        console.log('Sending request to create checkout session:', { project_id, impressions });
        const response = await axios.post('https://go.splithub.io/create-checkout-session', {
          project_id,
          impressions: parseInt(impressions, 10)
        });

        // Log the response to debug
        console.log('Checkout session response:', response.data);

        // Ensure response contains the 'url' field
        if (response.data.url) {
          window.location.href = response.data.url;
        } else {
          console.error('No URL returned in the response');
        }
      } catch (error) {
        console.error('Error creating checkout session:', error);
      }
    };

    if (project_id && impressions) {
      createCheckoutSession();
    } else {
      console.error('Missing project_id or impressions:', { project_id, impressions });
    }
  }, [project_id, impressions]);

  return <div>Redirecting to Stripe...</div>;
};

export default BuyImpressions;
