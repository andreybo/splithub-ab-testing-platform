import React, { createContext, useContext, useState } from 'react';
import axios from '/axiosConfig';
import toast from "react-hot-toast";

const WebsiteContext = createContext();

export const useWebsite = () => useContext(WebsiteContext);

export const WebsiteProvider = ({ children }) => {
  const [tests, setTests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchTestsForWebsite = async (websiteId) => {
    setIsLoading(true);
    try {
      const response = await axios.get(`/api/tests?website_id=${websiteId}`);
      setTests(response.data);
    } catch (error) {
      console.error('Error fetching tests:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const createTest = async (testData) => {
    try {
      const response = await axios.post('/api/tests', testData);
      return response.data;
    } catch (error) {
      console.error('Error creating test:', error);
      throw error;
    }
  };

  const updateTest = async (testId, updatedDetails) => {
    try {
      const response = await axios.put(`/api/tests/${testId}`, updatedDetails);
      return response.data;
    } catch (error) {
      console.error('Error updating test:', error);
      throw error;
    }
  };
  

  const deleteTest = async (testId) => {
    try {
      await axios.delete(`/api/tests/${testId}`);
      toast.success('Test deleted successfully');
    } catch (error) {
      console.error('Error deleting test:', error);
      console.log('Error deleting test. Please try again.');
    }
  };

  return (
    <WebsiteContext.Provider
      value={{
        tests,
        isLoading,
        fetchTestsForWebsite,
        createTest,
        updateTest,
        deleteTest,
      }}
    >
      {children}
    </WebsiteContext.Provider>
  );
};
