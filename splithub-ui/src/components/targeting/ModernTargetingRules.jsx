import { useState, useEffect } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Switch from '../ui/Switch';
import ModernInput from '../ui/ModernInput';
import ModernSelect from '../ui/ModernSelect';
import { getAllCountryOptions } from '../../utils/countryUtils';

// Simple Checkbox component for this file
const CheckboxInput = ({ id, label, checked, onChange, disabled }) => (
  <div className="flex items-center">
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2"
    />
    <label htmlFor={id} className="ml-2 text-sm font-medium text-gray-900">
      {label}
    </label>
  </div>
);

const RULE_SECTIONS = {
  basic: {
    title: 'Basic Targeting',
    icon: '🎯',
    description: 'Target users based on device, location, and visitor type',
    rules: ['device_type', 'visitor_type', 'country', 'region', 'city']
  },
  traffic: {
    title: 'Traffic Source Targeting',
    icon: '🔗',
    description: 'Control where visitors come from and URL parameters',
    rules: ['traffic_source', 'referrer', 'url_parameter', 'url_targeting']
  },
  advanced: {
    title: 'Advanced Targeting',
    icon: '⚙️',
    description: 'Browser, OS, custom segments, and events',
    rules: ['browser', 'os', 'browser_language', 'segment', 'event', 'ip_exclusion']
  }
};

const RULE_CONFIGS = {
  device_type: {
    title: 'Device Rules',
    description: 'Show experiment to every devices',
    options: ['desktop', 'tablet', 'mobile'],
    multiSelect: true
  },
  visitor_type: {
    title: 'Returning User Rules',
    description: 'Show experiment to every users only',
    options: ['new', 'returning'],
    multiSelect: true
  },
  country: {
    title: 'Country Rules',
    description: 'Show experiment on to visitors coming from every countries',
    options: getAllCountryOptions(),
    mode: 'whitelist' // or 'blacklist'
  },
  region: {
    title: 'Region Rules',
    description: 'Show experiment to every regions',
    mode: 'equal', // 'equal', 'not_equal'
    textInput: true
  },
  traffic_source: {
    title: 'UTM Source Targeting',
    description: 'Target users based on UTM parameters',
    fields: ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
  },
  referrer: {
    title: 'Referrer Rules',
    description: 'Target based on referrer URLs',
    includeExclude: true,
    matchTypes: ['exact', 'contains', 'domain']
  },
  url_parameter: {
    title: 'URL Parameter Rules',
    description: 'Show experiment to users with any URL parameters',
    parameterBased: true
  }
};

const ModernTargetingRules = ({ initialRules = [], onChange, disabled = false }) => {
  const [activeSection, setActiveSection] = useState('basic');
  const [rules, setRules] = useState(initialRules);
  const [enabledRules, setEnabledRules] = useState(new Set());

  useEffect(() => {
    setRules(initialRules);
    const enabled = new Set(initialRules.map(rule => rule.rule_type));
    setEnabledRules(enabled);
  }, [initialRules]);

  const updateRuleState = (ruleType, enabled, config = {}) => {
    let newRules = [...rules];

    if (enabled) {
      // Add or update rule
      const existingIndex = newRules.findIndex(r => r.rule_type === ruleType);
      const rule = {
        id: Date.now().toString(),
        rule_type: ruleType,
        rule_config: config,
        is_include: true,
        priority: newRules.length + 1,
        isNew: true
      };

      if (existingIndex >= 0) {
        newRules[existingIndex] = { ...newRules[existingIndex], rule_config: config };
      } else {
        newRules.push(rule);
      }

      setEnabledRules(prev => new Set([...prev, ruleType]));
    } else {
      // Remove rule
      newRules = newRules.filter(r => r.rule_type !== ruleType);
      setEnabledRules(prev => {
        const newSet = new Set(prev);
        newSet.delete(ruleType);
        return newSet;
      });
    }

    setRules(newRules);
    onChange?.(newRules);
  };

  const updateRuleConfig = (ruleType, config) => {
    const newRules = rules.map(rule =>
      rule.rule_type === ruleType ? { ...rule, rule_config: { ...rule.rule_config, ...config } } : rule
    );
    setRules(newRules);
    onChange?.(newRules);
  };

  const getRuleConfig = (ruleType) => {
    const rule = rules.find(r => r.rule_type === ruleType);
    return rule?.rule_config || {};
  };

  const renderDeviceTypeRule = () => {
    const isEnabled = enabledRules.has('device_type');
    const config = getRuleConfig('device_type');
    const selectedDevices = config.device_types || [];

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('device_type', checked, { device_types: [] })}
          disabled={disabled}
          label="Device Rules"
          description="Show experiment to every devices"
        />

        {isEnabled && (
          <div className="mt-4 space-y-3 border-l-2 border-blue-100 pl-4">
            {['Desktop', 'Tablet', 'Mobile'].map((device) => (
              <CheckboxInput
                key={device}
                id={`device-${device.toLowerCase()}`}
                label={device}
                checked={selectedDevices.includes(device.toLowerCase())}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const newDevices = checked
                    ? [...selectedDevices, device.toLowerCase()]
                    : selectedDevices.filter(d => d !== device.toLowerCase());
                  updateRuleConfig('device_type', { device_types: newDevices });
                }}
                disabled={disabled}
              />
            ))}
          </div>
        )}
      </Card>
    );
  };

  const renderVisitorTypeRule = () => {
    const isEnabled = enabledRules.has('visitor_type');
    const config = getRuleConfig('visitor_type');
    const selectedTypes = config.visitor_types || [];

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('visitor_type', checked, { visitor_types: [] })}
          disabled={disabled}
          label="Returning User Rules"
          description="Show experiment to every users only"
        />

        {isEnabled && (
          <div className="mt-4 space-y-3 border-l-2 border-green-100 pl-4">
            {[
              { key: 'new', label: 'New Users' },
              { key: 'returning', label: 'Returning Users' }
            ].map((type) => (
              <CheckboxInput
                key={type.key}
                id={`visitor-${type.key}`}
                label={type.label}
                checked={selectedTypes.includes(type.key)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const newTypes = checked
                    ? [...selectedTypes, type.key]
                    : selectedTypes.filter(t => t !== type.key);
                  updateRuleConfig('visitor_type', { visitor_types: newTypes });
                }}
                disabled={disabled}
              />
            ))}
          </div>
        )}
      </Card>
    );
  };

  const renderCountryRule = () => {
    const isEnabled = enabledRules.has('country');
    const config = getRuleConfig('country');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('country', checked, { countries: [] })}
          disabled={disabled}
          label="Country Rules"
          description="Show experiment on to visitors coming from every countries"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-red-100 pl-4">
            <ModernSelect
              label="Mode"
              value={config.mode || 'whitelist'}
              onChange={(value) => updateRuleConfig('country', { mode: value })}
              options={[
                { value: 'whitelist', label: 'Whitelist' },
                { value: 'blacklist', label: 'Blacklist' }
              ]}
              disabled={disabled}
            />

            <ModernSelect
              label="Select Countries"
              value=""
              onChange={(value) => {
                if (value) {
                  const countries = config.countries || [];
                  if (!countries.includes(value)) {
                    updateRuleConfig('country', { countries: [...countries, value] });
                  }
                }
              }}
              options={RULE_CONFIGS.country.options}
              placeholder="Select one"
              disabled={disabled}
            />

            {config.countries && config.countries.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Selected Countries:</label>
                <div className="flex flex-wrap gap-2">
                  {config.countries.map((countryCode) => {
                    const country = RULE_CONFIGS.country.options.find(c => c.value === countryCode);
                    return (
                      <span
                        key={countryCode}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {country?.label || countryCode}
                        <button
                          type="button"
                          className="ml-1 text-blue-600 hover:text-blue-500"
                          onClick={() => {
                            const countries = config.countries.filter(c => c !== countryCode);
                            updateRuleConfig('country', { countries });
                          }}
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    );
  };

  const renderRegionRule = () => {
    const isEnabled = enabledRules.has('region');
    const config = getRuleConfig('region');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('region', checked, { regions: [] })}
          disabled={disabled}
          label="Region Rules"
          description="Show experiment to every regions"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-yellow-100 pl-4">
            <ModernSelect
              label="Mode"
              value={config.mode || 'equal'}
              onChange={(value) => updateRuleConfig('region', { mode: value })}
              options={[
                { value: 'equal', label: 'Equal' },
                { value: 'not_equal', label: 'Not Equal' }
              ]}
              disabled={disabled}
            />

            <ModernInput
              label="Region name"
              value={config.region_name || ''}
              onChange={(value) => updateRuleConfig('region', { region_name: value, regions: [value] })}
              placeholder="Region name"
              disabled={disabled}
            />
          </div>
        )}
      </Card>
    );
  };

  const renderReferrerRule = () => {
    const isEnabled = enabledRules.has('referrer');
    const config = getRuleConfig('referrer');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('referrer', checked, { referrer_patterns: [] })}
          disabled={disabled}
          label="Referrer Rules"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-purple-100 pl-4">
            <div className="space-y-4">
              <div className="bg-green-50 p-3 rounded-md">
                <h4 className="text-sm font-medium text-green-800 flex items-center">
                  <span className="text-green-600 mr-2">✓</span>
                  Run experiment when referrer is ANY of these URLs:
                </h4>
                <div className="mt-3 space-y-2">
                  <div className="flex gap-2">
                    <ModernSelect
                      value={config.include_match_type || 'contains'}
                      onChange={(value) => updateRuleConfig('referrer', { include_match_type: value })}
                      options={[
                        { value: 'exact', label: 'Simple match' },
                        { value: 'contains', label: 'Contains' },
                        { value: 'domain', label: 'Domain' }
                      ]}
                      className="w-40"
                      disabled={disabled}
                    />
                    <ModernInput
                      value={config.include_pattern || ''}
                      onChange={(value) => updateRuleConfig('referrer', { include_pattern: value })}
                      placeholder="https://example.com"
                      className="flex-1"
                      disabled={disabled}
                    />
                    <Button
                      type="button"
                      onClick={() => {
                        if (config.include_pattern) {
                          const patterns = config.include_patterns || [];
                          updateRuleConfig('referrer', {
                            include_patterns: [...patterns, config.include_pattern],
                            include_pattern: ''
                          });
                        }
                      }}
                      className="px-3 py-2 text-sm"
                      disabled={disabled}
                    >
                      + Add URL
                    </Button>
                  </div>

                  {config.include_patterns && config.include_patterns.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-green-700">Include Patterns:</label>
                      <div className="flex flex-wrap gap-2">
                        {config.include_patterns.map((pattern, index) => (
                          <span
                            key={index}
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"
                          >
                            {pattern}
                            <button
                              type="button"
                              className="ml-1 text-green-600 hover:text-green-500"
                              onClick={() => {
                                const patterns = config.include_patterns.filter((_, i) => i !== index);
                                updateRuleConfig('referrer', { include_patterns: patterns });
                              }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-red-50 p-3 rounded-md">
                <h4 className="text-sm font-medium text-red-800 flex items-center">
                  <span className="text-red-600 mr-2">✗</span>
                  Never run experiment when referrer is on these URLs:
                </h4>
                <div className="mt-3 space-y-2">
                  <div className="flex gap-2">
                    <ModernSelect
                      value={config.exclude_match_type || 'contains'}
                      onChange={(value) => updateRuleConfig('referrer', { exclude_match_type: value })}
                      options={[
                        { value: 'exact', label: 'Simple match' },
                        { value: 'contains', label: 'Contains' },
                        { value: 'domain', label: 'Domain' }
                      ]}
                      className="w-40"
                      disabled={disabled}
                    />
                    <ModernInput
                      value={config.exclude_pattern || ''}
                      onChange={(value) => updateRuleConfig('referrer', { exclude_pattern: value })}
                      placeholder="https://example.com"
                      className="flex-1"
                      disabled={disabled}
                    />
                    <Button
                      type="button"
                      onClick={() => {
                        if (config.exclude_pattern) {
                          const patterns = config.exclude_patterns || [];
                          updateRuleConfig('referrer', {
                            exclude_patterns: [...patterns, config.exclude_pattern],
                            exclude_pattern: ''
                          });
                        }
                      }}
                      className="px-3 py-2 text-sm"
                      disabled={disabled}
                    >
                      + Add URL
                    </Button>
                  </div>

                  {config.exclude_patterns && config.exclude_patterns.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-red-700">Exclude Patterns:</label>
                      <div className="flex flex-wrap gap-2">
                        {config.exclude_patterns.map((pattern, index) => (
                          <span
                            key={index}
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800"
                          >
                            {pattern}
                            <button
                              type="button"
                              className="ml-1 text-red-600 hover:text-red-500"
                              onClick={() => {
                                const patterns = config.exclude_patterns.filter((_, i) => i !== index);
                                updateRuleConfig('referrer', { exclude_patterns: patterns });
                              }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>
    );
  };

  const renderTrafficSourceRule = () => {
    const isEnabled = enabledRules.has('traffic_source');
    const config = getRuleConfig('traffic_source');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('traffic_source', checked, { utm_rules: [] })}
          disabled={disabled}
          label="UTM Source Targeting"
          description="Target users based on UTM parameters"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-emerald-100 pl-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { key: 'utm_source', label: 'UTM Source', placeholder: 'google, facebook, newsletter' },
                { key: 'utm_medium', label: 'UTM Medium', placeholder: 'cpc, email, social' },
                { key: 'utm_campaign', label: 'UTM Campaign', placeholder: 'spring_sale, holiday' },
                { key: 'utm_term', label: 'UTM Term', placeholder: 'running shoes, laptop' },
                { key: 'utm_content', label: 'UTM Content', placeholder: 'banner_ad, text_link' }
              ].map((utm) => (
                <div key={utm.key} className="space-y-2">
                  <ModernInput
                    label={utm.label}
                    value={config[utm.key] || ''}
                    onChange={(value) => updateRuleConfig('traffic_source', { [utm.key]: value })}
                    placeholder={utm.placeholder}
                    disabled={disabled}
                  />
                </div>
              ))}
            </div>

            <div className="bg-emerald-50 p-3 rounded-md">
              <h4 className="text-sm font-medium text-emerald-800 flex items-center">
                <span className="text-emerald-600 mr-2">ℹ️</span>
                How it works:
              </h4>
              <div className="mt-2 text-xs text-emerald-700 space-y-1">
                <div>• Leave fields empty to ignore that UTM parameter</div>
                <div>• Use comma-separated values for multiple options (e.g., "google,facebook")</div>
                <div>• All specified parameters must match for the rule to apply</div>
              </div>
            </div>
          </div>
        )}
      </Card>
    );
  };

  const renderUrlParameterRule = () => {
    const isEnabled = enabledRules.has('url_parameter');
    const config = getRuleConfig('url_parameter');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('url_parameter', checked, { url_parameters: [] })}
          disabled={disabled}
          label="URL Parameter Rules"
          description="Target users based on URL parameters"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-cyan-100 pl-4">
            <div className="space-y-4">
              <div className="bg-blue-50 p-3 rounded-md">
                <h4 className="text-sm font-medium text-blue-800 flex items-center">
                  <span className="text-blue-600 mr-2">🔗</span>
                  URL Parameter Conditions:
                </h4>
                <div className="mt-3 space-y-2">
                  <div className="flex gap-2">
                    <ModernInput
                      value={config.param_name || ''}
                      onChange={(value) => updateRuleConfig('url_parameter', { param_name: value })}
                      placeholder="Parameter name (e.g., utm_source)"
                      className="flex-1"
                      disabled={disabled}
                    />
                    <ModernSelect
                      value={config.param_condition || 'exists'}
                      onChange={(value) => updateRuleConfig('url_parameter', { param_condition: value })}
                      options={[
                        { value: 'exists', label: 'Exists' },
                        { value: 'equals', label: 'Equals' },
                        { value: 'contains', label: 'Contains' },
                        { value: 'not_exists', label: 'Does not exist' }
                      ]}
                      className="w-40"
                      disabled={disabled}
                    />
                    {(config.param_condition === 'equals' || config.param_condition === 'contains') && (
                      <ModernInput
                        value={config.param_value || ''}
                        onChange={(value) => updateRuleConfig('url_parameter', { param_value: value })}
                        placeholder="Value"
                        className="flex-1"
                        disabled={disabled}
                      />
                    )}
                    <Button
                      type="button"
                      onClick={() => {
                        if (config.param_name) {
                          const parameters = config.url_parameters || [];
                          const newParam = {
                            name: config.param_name,
                            condition: config.param_condition || 'exists',
                            value: config.param_value || ''
                          };
                          updateRuleConfig('url_parameter', {
                            url_parameters: [...parameters, newParam],
                            param_name: '',
                            param_value: '',
                            param_condition: 'exists'
                          });
                        }
                      }}
                      className="px-3 py-2 text-sm"
                      disabled={disabled || !config.param_name}
                    >
                      + Add Parameter
                    </Button>
                  </div>

                  {config.url_parameters && config.url_parameters.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-blue-700">URL Parameter Rules:</label>
                      <div className="space-y-2">
                        {config.url_parameters.map((param, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-2 bg-white rounded border border-blue-200"
                          >
                            <div className="text-sm">
                              <span className="font-medium text-blue-800">{param.name}</span>
                              <span className="text-gray-600 mx-2">
                                {param.condition === 'exists' && 'exists'}
                                {param.condition === 'not_exists' && 'does not exist'}
                                {param.condition === 'equals' && `equals "${param.value}"`}
                                {param.condition === 'contains' && `contains "${param.value}"`}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="text-red-600 hover:text-red-500 text-sm"
                              onClick={() => {
                                const parameters = config.url_parameters.filter((_, i) => i !== index);
                                updateRuleConfig('url_parameter', { url_parameters: parameters });
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded-md">
                <h4 className="text-sm font-medium text-gray-700 flex items-center">
                  <span className="text-gray-600 mr-2">💡</span>
                  Examples:
                </h4>
                <div className="mt-2 text-xs text-gray-600 space-y-1">
                  <div>• <code>utm_source</code> exists - Any URL with utm_source parameter</div>
                  <div>• <code>utm_medium</code> equals "cpc" - Only paid search traffic</div>
                  <div>• <code>ref</code> contains "newsletter" - Newsletter referrals</div>
                  <div>• <code>debug</code> does not exist - Exclude debug URLs</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>
    );
  };

  const renderBrowserRule = () => {
    const isEnabled = enabledRules.has('browser');
    const config = getRuleConfig('browser');
    const selectedBrowsers = config.browsers || [];

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('browser', checked, { browsers: [] })}
          disabled={disabled}
          label="Browser Rules"
          description="Target users based on their browser"
        />

        {isEnabled && (
          <div className="mt-4 space-y-3 border-l-2 border-indigo-100 pl-4">
            {['Chrome', 'Firefox', 'Safari', 'Edge', 'Opera'].map((browser) => (
              <CheckboxInput
                key={browser}
                id={`browser-${browser.toLowerCase()}`}
                label={browser}
                checked={selectedBrowsers.includes(browser.toLowerCase())}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const newBrowsers = checked
                    ? [...selectedBrowsers, browser.toLowerCase()]
                    : selectedBrowsers.filter(b => b !== browser.toLowerCase());
                  updateRuleConfig('browser', { browsers: newBrowsers });
                }}
                disabled={disabled}
              />
            ))}
          </div>
        )}
      </Card>
    );
  };

  const renderOSRule = () => {
    const isEnabled = enabledRules.has('os');
    const config = getRuleConfig('os');
    const selectedOS = config.operating_systems || [];

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('os', checked, { operating_systems: [] })}
          disabled={disabled}
          label="Operating System Rules"
          description="Target users based on their operating system"
        />

        {isEnabled && (
          <div className="mt-4 space-y-3 border-l-2 border-orange-100 pl-4">
            {['Windows', 'macOS', 'Linux', 'iOS', 'Android'].map((os) => (
              <CheckboxInput
                key={os}
                id={`os-${os.toLowerCase()}`}
                label={os}
                checked={selectedOS.includes(os.toLowerCase())}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const newOS = checked
                    ? [...selectedOS, os.toLowerCase()]
                    : selectedOS.filter(o => o !== os.toLowerCase());
                  updateRuleConfig('os', { operating_systems: newOS });
                }}
                disabled={disabled}
              />
            ))}
          </div>
        )}
      </Card>
    );
  };

  const renderBrowserLanguageRule = () => {
    const isEnabled = enabledRules.has('browser_language');
    const config = getRuleConfig('browser_language');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('browser_language', checked, { languages: [] })}
          disabled={disabled}
          label="Browser Language Rules"
          description="Target users based on browser language"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-teal-100 pl-4">
            <ModernSelect
              label="Languages"
              value=""
              onChange={(value) => {
                if (value) {
                  const languages = config.languages || [];
                  if (!languages.includes(value)) {
                    updateRuleConfig('browser_language', { languages: [...languages, value] });
                  }
                }
              }}
              options={[
                { value: 'en', label: 'English' },
                { value: 'es', label: 'Spanish' },
                { value: 'fr', label: 'French' },
                { value: 'de', label: 'German' },
                { value: 'it', label: 'Italian' },
                { value: 'pt', label: 'Portuguese' },
                { value: 'ru', label: 'Russian' },
                { value: 'ja', label: 'Japanese' },
                { value: 'ko', label: 'Korean' },
                { value: 'zh', label: 'Chinese' }
              ]}
              placeholder="Select language"
              disabled={disabled}
            />

            {config.languages && config.languages.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Selected Languages:</label>
                <div className="flex flex-wrap gap-2">
                  {config.languages.map((langCode) => (
                    <span
                      key={langCode}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-100 text-teal-800"
                    >
                      {langCode.toUpperCase()}
                      <button
                        type="button"
                        className="ml-1 text-teal-600 hover:text-teal-500"
                        onClick={() => {
                          const languages = config.languages.filter(l => l !== langCode);
                          updateRuleConfig('browser_language', { languages });
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    );
  };

  const renderSegmentRule = () => {
    const isEnabled = enabledRules.has('segment');
    const config = getRuleConfig('segment');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('segment', checked, { segment_name: '' })}
          disabled={disabled}
          label="Custom Segment Rules"
          description="Target users based on custom segments"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-pink-100 pl-4">
            <ModernInput
              label="Segment Name"
              value={config.segment_name || ''}
              onChange={(value) => updateRuleConfig('segment', { segment_name: value })}
              placeholder="Enter segment name"
              disabled={disabled}
            />
          </div>
        )}
      </Card>
    );
  };

  const renderIPExclusionRule = () => {
    const isEnabled = enabledRules.has('ip_exclusion');
    const config = getRuleConfig('ip_exclusion');

    return (
      <Card className="p-4 space-y-4">
        <Switch
          checked={isEnabled}
          onChange={(checked) => updateRuleState('ip_exclusion', checked, { excluded_ips: [] })}
          disabled={disabled}
          label="IP Exclusion Rules"
          description="Exclude specific IP addresses from the experiment"
        />

        {isEnabled && (
          <div className="mt-4 space-y-4 border-l-2 border-gray-300 pl-4">
            <div className="flex gap-2">
              <ModernInput
                value={config.ip_input || ''}
                onChange={(value) => updateRuleConfig('ip_exclusion', { ip_input: value })}
                placeholder="192.168.1.1 or 192.168.1.0/24"
                className="flex-1"
                disabled={disabled}
              />
              <Button
                onClick={() => {
                  if (config.ip_input) {
                    const ips = config.excluded_ips || [];
                    updateRuleConfig('ip_exclusion', {
                      excluded_ips: [...ips, config.ip_input],
                      ip_input: ''
                    });
                  }
                }}
                className="px-3 py-2 text-sm"
                disabled={disabled}
              >
                + Add IP
              </Button>
            </div>

            {config.excluded_ips && config.excluded_ips.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Excluded IPs:</label>
                <div className="flex flex-wrap gap-2">
                  {config.excluded_ips.map((ip, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800"
                    >
                      {ip}
                      <button
                        type="button"
                        className="ml-1 text-gray-600 hover:text-gray-500"
                        onClick={() => {
                          const ips = config.excluded_ips.filter((_, i) => i !== index);
                          updateRuleConfig('ip_exclusion', { excluded_ips: ips });
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    );
  };

  const renderSection = (sectionKey) => {
    const section = RULE_SECTIONS[sectionKey];

    return (
      <div className="space-y-4">
        <div className="flex items-center space-x-3">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{section.title}</h3>
            <p className="text-sm text-gray-600">{section.description}</p>
          </div>
        </div>

        <div className="space-y-3">
          {sectionKey === 'basic' && (
            <>
              {renderDeviceTypeRule()}
              {renderVisitorTypeRule()}
              {renderCountryRule()}
              {renderRegionRule()}
            </>
          )}

          {sectionKey === 'traffic' && (
            <>
              {renderTrafficSourceRule()}
              {renderReferrerRule()}
              {renderUrlParameterRule()}
            </>
          )}

          {sectionKey === 'advanced' && (
            <>
              {renderBrowserRule()}
              {renderOSRule()}
              {renderBrowserLanguageRule()}
              {renderSegmentRule()}
              {renderIPExclusionRule()}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Advanced Targeting Rules</h2>
          <div className="text-sm text-gray-500">
            {rules.length} rule{rules.length !== 1 ? 's' : ''} configured
          </div>
        </div>

        {/* Section Navigation */}
        <div className="flex space-x-1 p-1 bg-gray-100 rounded-lg">
          {Object.entries(RULE_SECTIONS).map(([key, section]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSection(key)}
              className={`
                flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-md text-sm font-medium transition-colors
                ${activeSection === key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
                }
              `}
            >
              <span>{section.icon}</span>
              <span>{section.title}</span>
            </button>
          ))}
        </div>

        {/* Active Section Content */}
        <div className="min-h-[400px]">
          {renderSection(activeSection)}
        </div>
      </div>
    </Card>
  );
};

export default ModernTargetingRules;
