import React, { useState } from 'react';
import ModernTargetingRules from './ModernTargetingRules';
import TargetingRulesPreview from './TargetingRulesPreview';
import Card from '../ui/Card';
import Button from '../ui/Button';

const TargetingRulesDemo = () => {
  const [rules, setRules] = useState([]);
  const [showPreview, setShowPreview] = useState(false);

  const handleRulesChange = (newRules) => {
    setRules(newRules);
    console.log('Rules updated:', newRules);
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <Card className="p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Modern Targeting Rules Demo
        </h1>
        <p className="text-gray-600 mb-4">
          New modern interface for configuring targeting rules with beautiful switches, checkboxes and inputs.
        </p>

        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-500">
            {rules.length} rule{rules.length !== 1 ? 's' : ''} configured
          </div>
          {rules.length > 0 && (
            <Button
              onClick={() => setShowPreview(!showPreview)}
              variant={showPreview ? "primary" : "secondary"}
              size="sm"
            >
              {showPreview ? 'Hide Preview' : 'Show Preview'}
            </Button>
          )}
        </div>
      </Card>

      <ModernTargetingRules
        initialRules={rules}
        onChange={handleRulesChange}
        disabled={false}
      />

      {showPreview && rules.length > 0 && (
        <TargetingRulesPreview rules={rules} />
      )}
    </div>
  );
};

export default TargetingRulesDemo;
