import { useState, useEffect } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Toggle from '../ui/Toggle';
import Input from '../ui/Input';
import Select from '../ui/Select';
import TextArea from '../ui/TextArea';
import { getAllCountryOptions, getPopularCountryOptions, getCountryName } from '../../utils/countryUtils';

const RULE_TYPES = {
  url_targeting: 'URL Targeting',
  device_type: 'Device Type',
  visitor_type: 'Visitor Type',
  country: 'Country',
  region: 'Region',
  city: 'City',
  browser_language: 'Browser Language',
  traffic_source: 'Traffic Source',
  referrer: 'Referrer Rules',
  url_parameter: 'URL Parameter Rules',
  browser: 'Browser Rules',
  os: 'OS Rules',
  segment: 'Segment Rules',
  event: 'Event Rules',
  ip_exclusion: 'IP Exclusion'
};

const DEVICE_TYPES = ['desktop', 'tablet', 'mobile'];
const VISITOR_TYPES = ['new', 'returning'];
const MATCH_TYPES = ['exact', 'contains', 'starts_with', 'ends_with', 'regex'];
const REFERRER_MATCH_TYPES = ['exact', 'contains', 'domain'];

// Common countries for quick selection - popular countries sorted by usage
const COMMON_COUNTRIES = getPopularCountryOptions();

// All countries available from countryUtils
const ALL_COUNTRIES = getAllCountryOptions();

const COMMON_BROWSERS = [
  'Chrome', 'Safari', 'Firefox', 'Edge', 'Opera', 'Samsung Internet'
];

const COMMON_OS = [
  'Windows', 'macOS', 'Linux', 'iOS', 'Android', 'ChromeOS'
];

const COMMON_LANGUAGES = [
  'en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'ko', 'zh'
];

const AdvancedTargetingRules = ({ initialRules = [], onChange, disabled = false }) => {
  const [rules, setRules] = useState(initialRules);
  const [isEnabled, setIsEnabled] = useState(initialRules.length > 0);

  // Sync with initialRules changes
  useEffect(() => {
    setRules(initialRules);
    setIsEnabled(initialRules.length > 0);
  }, [initialRules]);

  const addRule = (ruleType) => {
    const newRule = {
      id: Date.now().toString(),
      rule_type: ruleType,
      rule_config: {},
      is_include: true,
      priority: rules.length + 1,
      isNew: true
    };
    const newRules = [...rules, newRule];
    setRules(newRules);
    onChange?.(isEnabled ? newRules : []);
  };

  const updateRule = (ruleId, updates) => {
    const newRules = rules.map(rule =>
      rule.id === ruleId ? { ...rule, ...updates } : rule
    );
    setRules(newRules);
    onChange?.(isEnabled ? newRules : []);
  };

  const removeRule = (ruleId) => {
    const newRules = rules.filter(rule => rule.id !== ruleId);
    setRules(newRules);
    onChange?.(isEnabled ? newRules : []);
  };

  const renderRuleConfig = (rule) => {
    const { rule_type, rule_config } = rule;

    switch (rule_type) {
      case 'url_targeting':
        return (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                URL Patterns
              </label>
              <TextArea
                value={rule_config.url_patterns?.join('\\n') || ''}
                onChange={(e) => updateRule(rule.id, {
                  rule_config: {
                    ...rule_config,
                    url_patterns: e.target.value.split('\\n').filter(Boolean)
                  }
                })}
                placeholder="Enter URLs, one per line&#10;https://example.com/page1&#10;https://example.com/page2"
                rows={3}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Match Type
              </label>
              <Select
                value={rule_config.url_match_type || 'exact'}
                onChange={(value) => updateRule(rule.id, {
                  rule_config: { ...rule_config, url_match_type: value }
                })}
                options={MATCH_TYPES.map(type => ({ value: type, label: type }))}
              />
            </div>
          </div>
        );

      case 'device_type':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Device Types
            </label>
            <div className="space-y-2">
              {DEVICE_TYPES.map(device => (
                <label key={device} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={rule_config.device_types?.includes(device) || false}
                    onChange={(e) => {
                      const devices = rule_config.device_types || [];
                      const newDevices = e.target.checked
                        ? [...devices, device]
                        : devices.filter(d => d !== device);
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, device_types: newDevices }
                      });
                    }}
                    className="mr-2"
                  />
                  <span className="capitalize">{device}</span>
                </label>
              ))}
            </div>
          </div>
        );

      case 'visitor_type':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Visitor Types
            </label>
            <div className="space-y-2">
              {VISITOR_TYPES.map(type => (
                <label key={type} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={rule_config.visitor_types?.includes(type) || false}
                    onChange={(e) => {
                      const types = rule_config.visitor_types || [];
                      const newTypes = e.target.checked
                        ? [...types, type]
                        : types.filter(t => t !== type);
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, visitor_types: newTypes }
                      });
                    }}
                    className="mr-2"
                  />
                  <span className="capitalize">{type}</span>
                </label>
              ))}
            </div>
          </div>
        );

      case 'country':
        return (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quick Country Selection
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {COMMON_COUNTRIES.map(country => (
                  <label key={country.value} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={rule_config.countries?.includes(country.value) || false}
                      onChange={(e) => {
                        const countries = rule_config.countries || [];
                        const newCountries = e.target.checked
                          ? [...countries, country.value]
                          : countries.filter(c => c !== country.value);
                        updateRule(rule.id, {
                          rule_config: { ...rule_config, countries: newCountries }
                        });
                      }}
                      className="mr-2"
                    />
                    <span className="text-sm">{country.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                All Countries Dropdown
              </label>
              <Select
                value=""
                onChange={(e) => {
                  if (e.target.value) {
                    const countries = rule_config.countries || [];
                    if (!countries.includes(e.target.value)) {
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, countries: [...countries, e.target.value] }
                      });
                    }
                  }
                }}
                options={[
                  { value: '', label: 'Select a country to add...' },
                  ...ALL_COUNTRIES
                ]}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Custom Country Codes
              </label>
              <Input
                value={rule_config.countries?.filter(c => !COMMON_COUNTRIES.some(cc => cc.value === c) && !ALL_COUNTRIES.some(ac => ac.value === c)).join(', ') || ''}
                onChange={(e) => {
                  const customCountries = e.target.value.split(',').map(c => c.trim()).filter(Boolean);
                  const quickCountries = rule_config.countries?.filter(c => COMMON_COUNTRIES.some(cc => cc.value === c)) || [];
                  const dropdownCountries = rule_config.countries?.filter(c => ALL_COUNTRIES.some(ac => ac.value === c) && !COMMON_COUNTRIES.some(cc => cc.value === c)) || [];
                  updateRule(rule.id, {
                    rule_config: { ...rule_config, countries: [...quickCountries, ...dropdownCountries, ...customCountries] }
                  });
                }}
                placeholder="Enter custom country codes separated by commas (e.g., XK, XX)"
              />
            </div>
            {rule_config.countries && rule_config.countries.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Selected Countries ({rule_config.countries.length})
                </label>
                <div className="flex flex-wrap gap-2">
                  {rule_config.countries.map((countryCode) => {
                    const countryName = getCountryName(countryCode);
                    return (
                      <span
                        key={countryCode}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {countryName} ({countryCode})
                        <button
                          type="button"
                          className="ml-1 text-blue-600 hover:text-blue-500"
                          onClick={() => {
                            const countries = rule_config.countries.filter(c => c !== countryCode);
                            updateRule(rule.id, {
                              rule_config: { ...rule_config, countries }
                            });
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
        );

      case 'referrer':
        return (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Referrer URLs
              </label>
              <TextArea
                value={rule_config.referrer_patterns?.join('\\n') || ''}
                onChange={(e) => updateRule(rule.id, {
                  rule_config: {
                    ...rule_config,
                    referrer_patterns: e.target.value.split('\\n').filter(Boolean)
                  }
                })}
                placeholder="Enter referrer URLs, one per line&#10;https://google.com&#10;https://facebook.com"
                rows={3}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Match Type
              </label>
              <Select
                value={rule_config.referrer_match_type || 'exact'}
                onChange={(value) => updateRule(rule.id, {
                  rule_config: { ...rule_config, referrer_match_type: value }
                })}
                options={REFERRER_MATCH_TYPES.map(type => ({ value: type, label: type }))}
              />
            </div>
          </div>
        );

      case 'url_parameter':
        return (
          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-700">
              URL Parameter Rules
            </label>
            {(rule_config.url_parameters || []).map((param, index) => (
              <div key={index} className="flex space-x-2 items-end">
                <div className="flex-1">
                  <Input
                    value={param.parameter_name || ''}
                    onChange={(e) => {
                      const params = [...(rule_config.url_parameters || [])];
                      params[index] = { ...params[index], parameter_name: e.target.value };
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, url_parameters: params }
                      });
                    }}
                    placeholder="Parameter name (e.g., utm_campaign)"
                  />
                </div>
                <div className="flex-1">
                  <Select
                    value={param.match_type || 'exact'}
                    onChange={(value) => {
                      const params = [...(rule_config.url_parameters || [])];
                      params[index] = { ...params[index], match_type: value };
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, url_parameters: params }
                      });
                    }}
                    options={[
                      { value: 'exact', label: 'is equal to' },
                      { value: 'contains', label: 'contains' }
                    ]}
                  />
                </div>
                <div className="flex-1">
                  <Input
                    value={param.parameter_value || ''}
                    onChange={(e) => {
                      const params = [...(rule_config.url_parameters || [])];
                      params[index] = { ...params[index], parameter_value: e.target.value };
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, url_parameters: params }
                      });
                    }}
                    placeholder="Parameter value"
                  />
                </div>
                <Button
                  onClick={() => {
                    const params = [...(rule_config.url_parameters || [])];
                    params.splice(index, 1);
                    updateRule(rule.id, {
                      rule_config: { ...rule_config, url_parameters: params }
                    });
                  }}
                  variant="danger"
                  size="sm"
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              onClick={() => {
                const params = [...(rule_config.url_parameters || []), {
                  parameter_name: '',
                  parameter_value: '',
                  match_type: 'exact'
                }];
                updateRule(rule.id, {
                  rule_config: { ...rule_config, url_parameters: params }
                });
              }}
              variant="secondary"
              size="sm"
            >
              Add Parameter Rule
            </Button>
          </div>
        );

      case 'traffic_source':
        return (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                UTM Sources
              </label>
              <Input
                value={rule_config.utm_sources?.join(', ') || ''}
                onChange={(e) => updateRule(rule.id, {
                  rule_config: {
                    ...rule_config,
                    utm_sources: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                  }
                })}
                placeholder="google, facebook, twitter"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                UTM Mediums
              </label>
              <Input
                value={rule_config.utm_mediums?.join(', ') || ''}
                onChange={(e) => updateRule(rule.id, {
                  rule_config: {
                    ...rule_config,
                    utm_mediums: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                  }
                })}
                placeholder="cpc, organic, social, email"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                UTM Campaigns
              </label>
              <Input
                value={rule_config.utm_campaigns?.join(', ') || ''}
                onChange={(e) => updateRule(rule.id, {
                  rule_config: {
                    ...rule_config,
                    utm_campaigns: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                  }
                })}
                placeholder="summer_sale, brand_awareness"
              />
            </div>
          </div>
        );

      case 'browser':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Browsers
            </label>
            <div className="space-y-2">
              {COMMON_BROWSERS.map(browser => (
                <label key={browser} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={rule_config.browsers?.includes(browser) || false}
                    onChange={(e) => {
                      const browsers = rule_config.browsers || [];
                      const newBrowsers = e.target.checked
                        ? [...browsers, browser]
                        : browsers.filter(b => b !== browser);
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, browsers: newBrowsers }
                      });
                    }}
                    className="mr-2"
                  />
                  <span>{browser}</span>
                </label>
              ))}
            </div>
          </div>
        );

      case 'os':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Operating Systems
            </label>
            <div className="space-y-2">
              {COMMON_OS.map(os => (
                <label key={os} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={rule_config.operating_systems?.includes(os) || false}
                    onChange={(e) => {
                      const systems = rule_config.operating_systems || [];
                      const newSystems = e.target.checked
                        ? [...systems, os]
                        : systems.filter(s => s !== os);
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, operating_systems: newSystems }
                      });
                    }}
                    className="mr-2"
                  />
                  <span>{os}</span>
                </label>
              ))}
            </div>
          </div>
        );

      case 'browser_language':
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Browser Languages
            </label>
            <div className="space-y-2">
              {COMMON_LANGUAGES.map(lang => (
                <label key={lang} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={rule_config.browser_languages?.includes(lang) || false}
                    onChange={(e) => {
                      const languages = rule_config.browser_languages || [];
                      const newLanguages = e.target.checked
                        ? [...languages, lang]
                        : languages.filter(l => l !== lang);
                      updateRule(rule.id, {
                        rule_config: { ...rule_config, browser_languages: newLanguages }
                      });
                    }}
                    className="mr-2"
                  />
                  <span>{lang.toUpperCase()}</span>
                </label>
              ))}
            </div>
          </div>
        );

      default:
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Rule Configuration (JSON)
            </label>
            <TextArea
              value={JSON.stringify(rule_config, null, 2)}
              onChange={(e) => {
                try {
                  const config = JSON.parse(e.target.value);
                  updateRule(rule.id, { rule_config: config });
                } catch (error) {
                  // Invalid JSON, don't update
                }
              }}
              rows={4}
              placeholder="{}"
            />
          </div>
        );
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Advanced Targeting Rules</h3>
          <p className="text-sm text-gray-600">
            Control which users see your experiment based on various criteria
          </p>
        </div>
        <Toggle
          checked={isEnabled}
          onChange={(enabled) => {
            setIsEnabled(enabled);
            // Immediately call onChange when user toggles
            onChange?.(enabled ? rules : []);
          }}
          disabled={disabled}
        />
      </div>

      {isEnabled && (
        <div className="space-y-6">
          {rules.map((rule) => (
            <Card key={rule.id} className="p-4 border-l-4 border-blue-500">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-4">
                  <h4 className="font-medium text-gray-900">
                    {RULE_TYPES[rule.rule_type]} Rule
                  </h4>
                  <Select
                    value={rule.is_include ? 'include' : 'exclude'}
                    onChange={(value) => updateRule(rule.id, { is_include: value === 'include' })}
                    options={[
                      { value: 'include', label: 'Include' },
                      { value: 'exclude', label: 'Exclude' }
                    ]}
                    className="w-32"
                  />
                </div>
                <Button
                  onClick={() => removeRule(rule.id)}
                  variant="danger"
                  size="sm"
                  disabled={disabled}
                >
                  Remove
                </Button>
              </div>

              {renderRuleConfig(rule)}
            </Card>
          ))}

          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <h4 className="text-lg font-medium text-gray-900 mb-2">Add New Rule</h4>
            <p className="text-gray-600 mb-4">
              Choose a targeting criteria to add to your experiment
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
              {Object.entries(RULE_TYPES).map(([key, label]) => (
                <Button
                  key={key}
                  onClick={() => addRule(key)}
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  className="text-xs"
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};

export default AdvancedTargetingRules;