import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Loading from '../ui/Loading';
import ModernTargetingRules from './ModernTargetingRules';
import TargetingRulesPreview from './TargetingRulesPreview';
import { useTargetingRules } from '../../hooks/useTargetingRules';

const TargetingRulesManager = forwardRef(({
  testId,
  initialRules = [],
  onChange,
  disabled = false,
  showPreview = true,
  showSaveButton = true
}, ref) => {
  const [rules, setRules] = useState(initialRules);
  const [previewMode, setPreviewMode] = useState(false);
  const {
    saveTargetingRules,
    loading: saving,
    error: saveError
  } = useTargetingRules();

  useEffect(() => {
    // Only sync if initialRules is different from current rules
    if (JSON.stringify(initialRules) !== JSON.stringify(rules)) {
      setRules(initialRules);
    }
  }, [initialRules]);

  const handleRulesChange = (newRules) => {
    setRules(newRules);
    onChange?.(newRules);
  };

  const handleSave = async () => {
    if (!testId) {
      console.error('Test ID is required to save targeting rules');
      return;
    }

    try {
      // Convert rules to the format expected by the API
      const rulesToSave = rules.map((rule, index) => ({
        rule_type: rule.rule_type,
        rule_config: rule.rule_config,
        is_include: rule.is_include,
        priority: rule.priority || index + 1
      }));

      await saveTargetingRules(testId, rulesToSave);

      // Show success message or handle success state
      console.log('Targeting rules saved successfully');
    } catch (error) {
      console.error('Failed to save targeting rules:', error);
    }
  };

  // Expose save function through ref
  useImperativeHandle(ref, () => ({
    saveRules: handleSave
  }), [handleSave]);

  const hasRules = rules && rules.length > 0;

  return (
    <div className="space-y-6">
      {/* Main Rules Configuration */}
      <ModernTargetingRules
        initialRules={rules}
        onChange={handleRulesChange}
        disabled={disabled}
      />

      {/* Preview Toggle and Actions */}
      {hasRules && showPreview && (
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button
              onClick={() => setPreviewMode(!previewMode)}
              variant={previewMode ? "primary" : "secondary"}
              size="sm"
            >
              {previewMode ? 'Hide Preview' : 'Show Preview'}
            </Button>

            {previewMode && (
              <span className="text-sm text-gray-600">
                {rules.length} rule{rules.length !== 1 ? 's' : ''} configured
              </span>
            )}
          </div>

          {showSaveButton && testId && (
            <div className="flex items-center space-x-2">
              {saveError && (
                <span className="text-sm text-red-600">
                  Failed to save rules
                </span>
              )}
              <Button
                onClick={handleSave}
                disabled={saving || disabled}
                variant="primary"
              >
                {saving ? <Loading size="sm" /> : 'Save Rules'}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Rules Preview */}
      {previewMode && hasRules && (
        <TargetingRulesPreview rules={rules} />
      )}


    </div>
  );
});

export default TargetingRulesManager;