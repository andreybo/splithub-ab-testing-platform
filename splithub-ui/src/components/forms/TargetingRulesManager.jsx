import React, { useState, useEffect } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import { useData } from '../../contexts/DataContext';
import toast from 'react-hot-toast';

const TargetingRulesManager = ({ testId, onRulesSaved, existingRules = [] }) => {
  const [targetingConfig, setTargetingConfig] = useState({
    // Quick Selection toggles
    quickSelection: {
      deviceTypes: {
        mobile: false,
        desktop: false,
        tablet: false
      },
      visitorTypes: {
        newVisitors: false,
        returningVisitors: false
      },
      countries: {
        unitedStates: false,
        canada: false,
        unitedKingdom: false,
        netherlands: false
      },
      browserLanguages: {
        english: false,
        dutch: false,
        spanish: false,
        french: false
      },
      trafficSourceControl: {
        excludeAllAds: false,
        googleAdsOnly: false,
        metaAdsOnly: false
      }
    },
    // Advanced toggles
    referrerRules: false,
    urlParameterRules: false
  });

  const [loading, setLoading] = useState(false);
  const { saveTargetingRules } = useData();

  useEffect(() => {
    // Convert existing rules to our UI state if they exist
    if (existingRules && existingRules.length > 0) {
      convertRulesToUIState(existingRules);
    }
  }, [existingRules]);

  const convertRulesToUIState = (rules) => {
    // Convert existing rules back to UI state
    // This is a simplified conversion - you might need to expand this
    const newConfig = { ...targetingConfig };

    rules.forEach(rule => {
      if (rule.rule_type === 'device_type' && rule.rule_config.device_types) {
        rule.rule_config.device_types.forEach(device => {
          if (device === 'mobile') newConfig.quickSelection.deviceTypes.mobile = true;
          if (device === 'desktop') newConfig.quickSelection.deviceTypes.desktop = true;
          if (device === 'tablet') newConfig.quickSelection.deviceTypes.tablet = true;
        });
      }
      // Add more conversions as needed
    });

    setTargetingConfig(newConfig);
  };

  const updateQuickSelection = (category, key, value) => {
    setTargetingConfig(prev => ({
      ...prev,
      quickSelection: {
        ...prev.quickSelection,
        [category]: {
          ...prev.quickSelection[category],
          [key]: value
        }
      }
    }));
  };

  const updateAdvancedToggle = (key, value) => {
    setTargetingConfig(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const convertUIStateToRules = () => {
    const rules = [];
    let priority = 1;

    // Device Types
    const selectedDevices = [];
    if (targetingConfig.quickSelection.deviceTypes.mobile) selectedDevices.push('mobile');
    if (targetingConfig.quickSelection.deviceTypes.desktop) selectedDevices.push('desktop');
    if (targetingConfig.quickSelection.deviceTypes.tablet) selectedDevices.push('tablet');

    if (selectedDevices.length > 0) {
      rules.push({
        rule_type: 'device_type',
        rule_config: { device_types: selectedDevices },
        is_include: true,
        priority: priority++
      });
    }

    // Visitor Types
    const selectedVisitorTypes = [];
    if (targetingConfig.quickSelection.visitorTypes.newVisitors) selectedVisitorTypes.push('new');
    if (targetingConfig.quickSelection.visitorTypes.returningVisitors) selectedVisitorTypes.push('returning');

    if (selectedVisitorTypes.length > 0) {
      rules.push({
        rule_type: 'visitor_type',
        rule_config: { visitor_types: selectedVisitorTypes },
        is_include: true,
        priority: priority++
      });
    }

    // Countries
    const selectedCountries = [];
    if (targetingConfig.quickSelection.countries.unitedStates) selectedCountries.push('US');
    if (targetingConfig.quickSelection.countries.canada) selectedCountries.push('CA');
    if (targetingConfig.quickSelection.countries.unitedKingdom) selectedCountries.push('GB');
    if (targetingConfig.quickSelection.countries.netherlands) selectedCountries.push('NL');

    if (selectedCountries.length > 0) {
      rules.push({
        rule_type: 'country',
        rule_config: { countries: selectedCountries },
        is_include: true,
        priority: priority++
      });
    }

    // Browser Languages
    const selectedLanguages = [];
    if (targetingConfig.quickSelection.browserLanguages.english) selectedLanguages.push('en');
    if (targetingConfig.quickSelection.browserLanguages.dutch) selectedLanguages.push('nl');
    if (targetingConfig.quickSelection.browserLanguages.spanish) selectedLanguages.push('es');
    if (targetingConfig.quickSelection.browserLanguages.french) selectedLanguages.push('fr');

    if (selectedLanguages.length > 0) {
      rules.push({
        rule_type: 'browser_language',
        rule_config: { browser_languages: selectedLanguages },
        is_include: true,
        priority: priority++
      });
    }

    // Traffic Source Control
    if (targetingConfig.quickSelection.trafficSourceControl.excludeAllAds) {
      rules.push({
        rule_type: 'traffic_source',
        rule_config: { utm_sources: ['google', 'facebook', 'meta', 'bing', 'yahoo'] },
        is_include: false, // exclude
        priority: priority++
      });
    }

    if (targetingConfig.quickSelection.trafficSourceControl.googleAdsOnly) {
      rules.push({
        rule_type: 'traffic_source',
        rule_config: { utm_sources: ['google'] },
        is_include: true,
        priority: priority++
      });
    }

    if (targetingConfig.quickSelection.trafficSourceControl.metaAdsOnly) {
      rules.push({
        rule_type: 'traffic_source',
        rule_config: { utm_sources: ['facebook', 'meta', 'instagram'] },
        is_include: true,
        priority: priority++
      });
    }

    return rules;
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const rulesToSave = convertUIStateToRules();
      await saveTargetingRules(testId, rulesToSave);
      toast.success('Targeting rules saved successfully');
      if (onRulesSaved) onRulesSaved();
    } catch (error) {
      console.error('Error saving targeting rules:', error);
      toast.error('Failed to save targeting rules');
    } finally {
      setLoading(false);
    }
  };

  const ToggleButton = ({ active, onClick, children, icon }) => (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${active
        ? 'bg-blue-100 text-blue-800 border border-blue-300'
        : 'bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200'
        }`}
    >
      {icon && <span className="text-lg">{icon}</span>}
      {children}
    </button>
  );

  const ToggleSwitch = ({ enabled, onChange, label, description }) => (
    <div className="flex items-center justify-between py-3">
      <div>
        <div className="text-sm font-medium text-gray-900">{label}</div>
        {description && <div className="text-xs text-gray-500">{description}</div>}
      </div>
      <button
        onClick={() => onChange(!enabled)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${enabled ? 'bg-blue-600' : 'bg-gray-300'
          }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
        />
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Quick Selection Card */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <span className="text-yellow-500 text-xl">⚡</span>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Quick Selection</h3>
            <p className="text-sm text-gray-600">Set up common targeting rules with one-click presets</p>
          </div>
        </div>

        {/* Device Type */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Device Type</h4>
          <div className="flex flex-wrap gap-2">
            <ToggleButton
              active={targetingConfig.quickSelection.deviceTypes.mobile}
              onClick={() => updateQuickSelection('deviceTypes', 'mobile', !targetingConfig.quickSelection.deviceTypes.mobile)}
              icon="📱"
            >
              Mobile
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.deviceTypes.desktop}
              onClick={() => updateQuickSelection('deviceTypes', 'desktop', !targetingConfig.quickSelection.deviceTypes.desktop)}
              icon="🖥️"
            >
              Desktop
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.deviceTypes.tablet}
              onClick={() => updateQuickSelection('deviceTypes', 'tablet', !targetingConfig.quickSelection.deviceTypes.tablet)}
              icon="📋"
            >
              Tablet
            </ToggleButton>
          </div>
        </div>

        {/* Visitor Type */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Visitor Type</h4>
          <div className="flex flex-wrap gap-2">
            <ToggleButton
              active={targetingConfig.quickSelection.visitorTypes.newVisitors}
              onClick={() => updateQuickSelection('visitorTypes', 'newVisitors', !targetingConfig.quickSelection.visitorTypes.newVisitors)}
              icon="👤"
            >
              New visitors
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.visitorTypes.returningVisitors}
              onClick={() => updateQuickSelection('visitorTypes', 'returningVisitors', !targetingConfig.quickSelection.visitorTypes.returningVisitors)}
              icon="👥"
            >
              Returning visitors
            </ToggleButton>
          </div>
        </div>

        {/* Quick Country Selection */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Quick Country Selection</h4>
          <div className="flex flex-wrap gap-2">
            <ToggleButton
              active={targetingConfig.quickSelection.countries.unitedStates}
              onClick={() => updateQuickSelection('countries', 'unitedStates', !targetingConfig.quickSelection.countries.unitedStates)}
              icon="🇺🇸"
            >
              United States
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.countries.canada}
              onClick={() => updateQuickSelection('countries', 'canada', !targetingConfig.quickSelection.countries.canada)}
              icon="🇨🇦"
            >
              Canada
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.countries.unitedKingdom}
              onClick={() => updateQuickSelection('countries', 'unitedKingdom', !targetingConfig.quickSelection.countries.unitedKingdom)}
              icon="🇬🇧"
            >
              United Kingdom
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.countries.netherlands}
              onClick={() => updateQuickSelection('countries', 'netherlands', !targetingConfig.quickSelection.countries.netherlands)}
              icon="🇳🇱"
            >
              Netherlands
            </ToggleButton>
          </div>
        </div>

        {/* Browser Language */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Browser Language</h4>
          <div className="flex flex-wrap gap-2">
            <ToggleButton
              active={targetingConfig.quickSelection.browserLanguages.english}
              onClick={() => updateQuickSelection('browserLanguages', 'english', !targetingConfig.quickSelection.browserLanguages.english)}
              icon="🇺🇸"
            >
              English
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.browserLanguages.dutch}
              onClick={() => updateQuickSelection('browserLanguages', 'dutch', !targetingConfig.quickSelection.browserLanguages.dutch)}
              icon="🇳🇱"
            >
              Dutch
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.browserLanguages.spanish}
              onClick={() => updateQuickSelection('browserLanguages', 'spanish', !targetingConfig.quickSelection.browserLanguages.spanish)}
              icon="🇪🇸"
            >
              Spanish
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.browserLanguages.french}
              onClick={() => updateQuickSelection('browserLanguages', 'french', !targetingConfig.quickSelection.browserLanguages.french)}
              icon="🇫🇷"
            >
              French
            </ToggleButton>
          </div>
        </div>

        {/* Traffic Source Control */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Traffic Source Control</h4>
          <div className="flex flex-wrap gap-2">
            <ToggleButton
              active={targetingConfig.quickSelection.trafficSourceControl.excludeAllAds}
              onClick={() => updateQuickSelection('trafficSourceControl', 'excludeAllAds', !targetingConfig.quickSelection.trafficSourceControl.excludeAllAds)}
              icon="🚫"
            >
              Exclude All Ads
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.trafficSourceControl.googleAdsOnly}
              onClick={() => updateQuickSelection('trafficSourceControl', 'googleAdsOnly', !targetingConfig.quickSelection.trafficSourceControl.googleAdsOnly)}
              icon="📊"
            >
              Google Ads Only
            </ToggleButton>
            <ToggleButton
              active={targetingConfig.quickSelection.trafficSourceControl.metaAdsOnly}
              onClick={() => updateQuickSelection('trafficSourceControl', 'metaAdsOnly', !targetingConfig.quickSelection.trafficSourceControl.metaAdsOnly)}
              icon="📘"
            >
              Meta Ads Only
            </ToggleButton>
          </div>
        </div>
      </Card>

      {/* Traffic Source Targeting Card */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <span className="text-blue-500 text-xl">🔗</span>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Traffic Source Targeting</h3>
            <p className="text-sm text-gray-600">Control where visitors come from and URL parameters</p>
          </div>
        </div>

        <div className="space-y-1">
          <ToggleSwitch
            enabled={targetingConfig.referrerRules}
            onChange={(value) => updateAdvancedToggle('referrerRules', value)}
            label="Referrer Rules"
            description="Setup more Referrer targeting rules"
          />

          <ToggleSwitch
            enabled={targetingConfig.urlParameterRules}
            onChange={(value) => updateAdvancedToggle('urlParameterRules', value)}
            label="URL Parameter Rules"
            description="Show experiment to users with any URL parameters"
          />
        </div>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          isLoading={loading}
          disabled={loading}
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          Save Targeting Rules
        </Button>
      </div>
    </div>
  );
};

export default TargetingRulesManager;
