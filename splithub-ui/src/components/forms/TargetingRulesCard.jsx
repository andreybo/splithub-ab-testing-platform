import React, { useState, useEffect } from 'react';
import { useTargetingRules } from '../../hooks/useTargetingRules';
import TargetingRulesPreview from '../ui/TargetingRulesPreview';
import Button from '../ui/Button';

const TargetingRulesCard = ({ testId, testStatus, onRulesChange }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const {
    rules,
    loading,
    error,
    saveRules,
    addRule,
    updateRule,
    removeRule,
    getRulesSummary
  } = useTargetingRules(testId);

  const rulesSummary = getRulesSummary();
  const isTestActive = testStatus === 'active' || testStatus === 'running';

  useEffect(() => {
    if (onRulesChange && typeof onRulesChange === 'function') {
      onRulesChange(rules, rulesSummary);
    }
  }, [rules, rulesSummary, onRulesChange]);

  const handleToggleExpanded = () => {
    setIsExpanded(!isExpanded);
  };

  const handleSaveRules = async () => {
    const success = await saveRules(rules);
    if (success) {
      setIsExpanded(false);
      setShowPreview(true);
    }
  };

  const handleAddQuickRule = (ruleType, config) => {
    addRule({
      rule_type: ruleType,
      rule_config: config,
      is_include: true,
      priority: rules.length + 1
    });
  };

  if (loading) {
    return (
      <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-300 rounded w-1/3 mb-2"></div>
          <div className="h-3 bg-gray-300 rounded w-2/3"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 rounded-lg border border-red-200">
        <div className="text-red-700 text-sm">
          Error loading targeting rules: {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Header */}
      <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="text-sm font-medium text-gray-700">
            Targeting Rules
          </div>
          {rulesSummary.total > 0 && (
            <div className={`px-2 py-1 rounded text-xs font-medium ${rulesSummary.hasConflicts
                ? 'bg-yellow-100 text-yellow-800'
                : 'bg-green-100 text-green-800'
              }`}>
              {rulesSummary.total} rule{rulesSummary.total !== 1 ? 's' : ''}
            </div>
          )}
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleExpanded}
            disabled={isTestActive}
          >
            {isExpanded ? 'Close' : 'Configure'}
          </Button>
        </div>
      </div>

      {/* Rules Preview */}
      {showPreview && !isExpanded && rulesSummary.total > 0 && (
        <div className="p-4 bg-white rounded-lg border border-gray-200">
          <TargetingRulesPreview rules={rules} />
        </div>
      )}

      {/* Quick Setup - Only for new tests */}
      {isExpanded && rulesSummary.total === 0 && (
        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
          <div className="text-sm font-medium text-blue-800 mb-3">
            Quick Setup
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleAddQuickRule('device_type', { device_types: ['desktop'] })}
            >
              Desktop Only
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleAddQuickRule('device_type', { device_types: ['mobile'] })}
            >
              Mobile Only
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleAddQuickRule('visitor_type', { visitor_types: ['new'] })}
            >
              New Visitors
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleAddQuickRule('visitor_type', { visitor_types: ['returning'] })}
            >
              Returning Visitors
            </Button>
          </div>
        </div>
      )}

      {/* Test Status Warning */}
      {isExpanded && isTestActive && (
        <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
          <div className="text-yellow-800 text-sm">
            ⚠️ Test is currently active. Modifying targeting rules will affect running experiments.
          </div>
        </div>
      )}

      {/* Save Changes */}
      {isExpanded && (
        <div className="flex justify-end space-x-2">
          <Button
            variant="outline"
            onClick={() => {
              setIsExpanded(false);
              setShowPreview(true);
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveRules}
            disabled={loading}
          >
            Save Rules
          </Button>
        </div>
      )}
    </div>
  );
};

export default TargetingRulesCard;
