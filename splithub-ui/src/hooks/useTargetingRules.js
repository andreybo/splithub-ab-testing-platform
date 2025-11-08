import { useState, useEffect, useCallback } from 'react';
import axios from '/axiosConfig';

export const useTargetingRules = (testId) => {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Load rules for a test
  const loadRules = useCallback(async () => {
    if (!testId) return;

    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`/api/tests/${testId}/targeting-rules`);
      setRules(response.data?.rules || []);
    } catch (err) {
      setError('Failed to load targeting rules');
      console.error('Error loading targeting rules:', err);
    } finally {
      setLoading(false);
    }
  }, [testId]);

  // Save rules for a test
  const saveRules = useCallback(async (newRules) => {
    if (!testId) return false;

    setLoading(true);
    setError(null);
    try {
      const response = await axios.post(`/api/tests/${testId}/targeting-rules`, {
        rules: newRules
      });
      const savedRules = response.data?.rules || [];
      setRules(savedRules);
      return true;
    } catch (err) {
      setError('Failed to save targeting rules');
      console.error('Error saving targeting rules:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, [testId]);

  // Save targeting rules (new method name for consistency)
  const saveTargetingRules = useCallback(async (targetTestId, newRules) => {
    if (!targetTestId) {
      throw new Error('Test ID is required');
    }

    setLoading(true);
    setError(null);

    try {
      const response = await axios.post(`/api/tests/${targetTestId}/targeting-rules`, {
        rules: newRules
      });

      const savedRules = response.data?.rules || [];
      if (targetTestId === testId) {
        setRules(savedRules);
      }
      return savedRules;
    } catch (err) {
      console.error('Error saving targeting rules:', err);
      const errorMessage = err.response?.data?.detail || err.message || 'Failed to save targeting rules';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [testId]);

  // Evaluate if current user matches rules
  const evaluateForUser = useCallback(async (evaluationContext) => {
    if (!testId || rules.length === 0) return { eligible: true };

    try {
      const response = await axios.post(`/api/tests/${testId}/targeting-rules/evaluate`, {
        context: evaluationContext
      });
      return response.data;
    } catch (err) {
      console.error('Error evaluating targeting rules:', err);
      return { eligible: true, error: err.message };
    }
  }, [testId, rules]);

  // Add a new rule
  const addRule = useCallback((rule) => {
    const newRule = {
      rule_id: `rule_${Date.now()}`,
      priority: rules.length + 1,
      ...rule
    };
    setRules(prev => [...prev, newRule]);
  }, [rules.length]);

  // Update a rule
  const updateRule = useCallback((ruleId, updates) => {
    setRules(prev => prev.map(rule =>
      rule.rule_id === ruleId ? { ...rule, ...updates } : rule
    ));
  }, []);

  // Remove a rule
  const removeRule = useCallback((ruleId) => {
    setRules(prev => prev.filter(rule => rule.rule_id !== ruleId));
  }, []);

  // Reorder rules by priority
  const reorderRules = useCallback((newOrder) => {
    const reorderedRules = newOrder.map((rule, index) => ({
      ...rule,
      priority: index + 1
    }));
    setRules(reorderedRules);
  }, []);

  // Get rules summary for preview
  const getRulesSummary = useCallback(() => {
    const includeRules = rules.filter(r => r.is_include);
    const excludeRules = rules.filter(r => !r.is_include);

    return {
      total: rules.length,
      include: includeRules.length,
      exclude: excludeRules.length,
      isEmpty: rules.length === 0,
      hasConflicts: includeRules.length > 0 && excludeRules.length > 0
    };
  }, [rules]);

  // Load rules when testId changes
  useEffect(() => {
    if (testId) {
      loadRules();
    } else {
      setRules([]);
    }
  }, [testId, loadRules]);

  return {
    rules,
    loading,
    error,
    loadRules,
    saveRules,
    saveTargetingRules, // Export both methods for flexibility
    evaluateForUser,
    addRule,
    updateRule,
    removeRule,
    reorderRules,
    getRulesSummary,
    setRules
  };
};
