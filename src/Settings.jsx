import { useState, useEffect } from 'react';
import {
    Box,
    Heading,
    Button,
    VStack,
    HStack,
    Input,
    Icon,
    Text,
    useToast,
    Badge,
    Divider,
    Select,
    Collapse,
    FormControl,
    FormLabel,
    FormHelperText,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    Checkbox,
} from '@chakra-ui/react';
import { FiSettings, FiX, FiPlus, FiSave, FiEdit2, FiChevronDown, FiChevronUp } from 'react-icons/fi';

const COLOR_OPTIONS = ['blue', 'green', 'purple', 'orange', 'red', 'pink', 'gray', 'cyan', 'teal', 'yellow'];

export function Settings({ onClose, onSave }) {
    const [domains, setDomains] = useState([]);
    const [newDomain, setNewDomain] = useState('');
    const [editingDomainIndex, setEditingDomainIndex] = useState(null);
    const [expandedDomainIndex, setExpandedDomainIndex] = useState(null);
    const [loading, setLoading] = useState(false);
    const toast = useToast();

    useEffect(() => {
        loadDomains();
    }, []);

    const loadDomains = async () => {
        try {
            const result = await chrome.storage.sync.get(['domains']);
            if (result.domains) {
                setDomains(result.domains);
            } else {
                const defaults = [
                    {
                        pattern: 'https://developer.chrome.com/*',
                        name: 'Chrome Docs',
                        color: 'blue',
                        priority: 1,
                        rules: [
                            {
                                type: 'path',
                                pathPattern: '/docs/webstore/*',
                                name: 'Chrome Web Store',
                                category: 'webstore',
                                color: 'purple',
                            },
                            {
                                type: 'path',
                                pathPattern: '/docs/extensions/*',
                                name: 'Chrome Extensions',
                                category: 'extensions',
                                color: 'blue',
                            },
                        ],
                    },
                ];
                setDomains(defaults);
                await chrome.storage.sync.set({ domains: defaults });
            }
        } catch (error) {
            toast({
                title: 'Error loading domains',
                description: error.message,
                status: 'error',
                duration: 3000,
            });
        }
    };

    const addDomain = () => {
        if (!newDomain.trim()) {
            toast({
                title: 'Invalid domain',
                description: 'Please enter a valid URL pattern (e.g., https://example.com/*)',
                status: 'warning',
                duration: 3000,
            });
            return;
        }

        try {
            const urlPattern = newDomain.trim();
            if (!urlPattern.includes('://')) {
                throw new Error('URL must include protocol (https:// or http://)');
            }

            const urlObj = new URL(urlPattern.replace('/*', ''));
            const domainName = urlObj.hostname.replace('www.', '');
            const name = domainName.split('.')[0].charAt(0).toUpperCase() + domainName.split('.')[0].slice(1);

            const newDomainObj = {
                pattern: urlPattern.endsWith('/*') ? urlPattern : urlPattern + '/*',
                name: name,
                color: 'blue',
                priority: domains.length + 1,
                rules: [],
            };

            setDomains([...domains, newDomainObj]);
            setNewDomain('');
            setExpandedDomainIndex(domains.length);
        } catch (error) {
            toast({
                title: 'Invalid URL',
                description: error.message,
                status: 'error',
                duration: 3000,
            });
        }
    };

    const removeDomain = (index) => {
        setDomains(domains.filter((_, i) => i !== index));
        if (expandedDomainIndex === index) {
            setExpandedDomainIndex(null);
        }
    };

    const addRule = (domainIndex) => {
        const updatedDomains = [...domains];
        if (!updatedDomains[domainIndex].rules) {
            updatedDomains[domainIndex].rules = [];
        }
        updatedDomains[domainIndex].rules.push({
            type: 'path',
            name: '',
            color: updatedDomains[domainIndex].color || 'blue',
        });
        setDomains(updatedDomains);
    };

    const removeRule = (domainIndex, ruleIndex) => {
        const updatedDomains = [...domains];
        updatedDomains[domainIndex].rules = updatedDomains[domainIndex].rules.filter((_, i) => i !== ruleIndex);
        setDomains(updatedDomains);
    };

    const updateRule = (domainIndex, ruleIndex, field, value) => {
        const updatedDomains = [...domains];
        updatedDomains[domainIndex].rules[ruleIndex] = {
            ...updatedDomains[domainIndex].rules[ruleIndex],
            [field]: value,
        };
        setDomains(updatedDomains);
    };

    const updateDomain = (index, field, value) => {
        const updatedDomains = [...domains];
        updatedDomains[index] = {
            ...updatedDomains[index],
            [field]: value,
        };
        setDomains(updatedDomains);
    };

    const saveDomains = async () => {
        setLoading(true);
        try {
            // Collect all patterns for permission requests
            const patterns = [];
            domains.forEach(domain => {
                if (domain.pattern) patterns.push(domain.pattern);
                if (domain.rules) {
                    domain.rules.forEach(rule => {
                        if (rule.urlPattern) patterns.push(rule.urlPattern);
                        if (rule.hostnamePattern && domain.pattern) {
                            const protocol = domain.pattern.split('://')[0] || 'https';
                            patterns.push(`${protocol}://${rule.hostnamePattern}`);
                        }
                    });
                }
            });

            if (patterns.length > 0) {
                const granted = await chrome.permissions.request({
                    origins: patterns,
                });

                if (!granted) {
                    toast({
                        title: 'Permission denied',
                        description: 'Please grant permissions to access the domains',
                        status: 'error',
                        duration: 3000,
                    });
                    setLoading(false);
                    return;
                }
            }

            await chrome.storage.sync.set({ domains });
            toast({
                title: 'Settings saved',
                description: `Saved ${domains.length} domain(s) with smart rules`,
                status: 'success',
                duration: 3000,
            });

            if (onSave) onSave(domains);
            if (onClose) onClose();
        } catch (error) {
            toast({
                title: 'Error saving settings',
                description: error.message,
                status: 'error',
                duration: 3000,
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box w="500px" maxH="700px" p={4} overflowY="auto">
            <VStack spacing={4} align="stretch">
                <HStack justify="space-between" align="center">
                    <HStack>
                        <Icon as={FiSettings} color="blue.600" />
                        <Heading size="md" color="blue.600">
                            Smart Grouping Rules
                        </Heading>
                    </HStack>
                    <Button size="sm" variant="ghost" onClick={onClose}>
                        <Icon as={FiX} />
                    </Button>
                </HStack>

                <Box>
                    <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                        Add Domain
                    </Text>
                    <HStack mb={3}>
                        <Input
                            placeholder="https://example.com/*"
                            value={newDomain}
                            onChange={(e) => setNewDomain(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && addDomain()}
                            size="sm"
                        />
                        <Button
                            leftIcon={<Icon as={FiPlus} />}
                            onClick={addDomain}
                            size="sm"
                            colorScheme="blue"
                        >
                            Add
                        </Button>
                    </HStack>
                </Box>

                <Divider />

                <VStack spacing={3} align="stretch" maxH="450px" overflowY="auto">
                    {domains.map((domain, domainIndex) => (
                        <Box
                            key={domainIndex}
                            p={3}
                            borderRadius="md"
                            bg="gray.50"
                            border="1px solid"
                            borderColor="gray.200"
                        >
                            <VStack spacing={3} align="stretch">
                                <HStack justify="space-between">
                                    <HStack flex={1}>
                                        <Badge colorScheme={domain.color} size="sm">
                                            {domain.name}
                                        </Badge>
                                        <Text fontSize="xs" color="gray.600" wordBreak="break-all">
                                            {domain.pattern}
                                        </Text>
                                    </HStack>
                                    <HStack>
                                        <Button
                                            size="xs"
                                            variant="ghost"
                                            onClick={() => setExpandedDomainIndex(
                                                expandedDomainIndex === domainIndex ? null : domainIndex
                                            )}
                                        >
                                            <Icon as={expandedDomainIndex === domainIndex ? FiChevronUp : FiChevronDown} />
                                        </Button>
                                        <Button
                                            size="xs"
                                            variant="ghost"
                                            colorScheme="red"
                                            onClick={() => removeDomain(domainIndex)}
                                        >
                                            <Icon as={FiX} />
                                        </Button>
                                    </HStack>
                                </HStack>

                                <Collapse in={expandedDomainIndex === domainIndex} animateOpacity>
                                    <VStack spacing={3} align="stretch" pt={2}>
                                        <HStack>
                                            <FormControl size="sm">
                                                <FormLabel fontSize="xs">Domain Name</FormLabel>
                                                <Input
                                                    size="xs"
                                                    value={domain.name}
                                                    onChange={(e) => updateDomain(domainIndex, 'name', e.target.value)}
                                                />
                                            </FormControl>
                                            <FormControl size="sm" w="120px">
                                                <FormLabel fontSize="xs">Color</FormLabel>
                                                <Select
                                                    size="xs"
                                                    value={domain.color}
                                                    onChange={(e) => updateDomain(domainIndex, 'color', e.target.value)}
                                                >
                                                    {COLOR_OPTIONS.map(color => (
                                                        <option key={color} value={color}>{color}</option>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                            <FormControl size="sm" w="80px">
                                                <FormLabel fontSize="xs">Priority</FormLabel>
                                                <NumberInput
                                                    size="xs"
                                                    value={domain.priority || domainIndex + 1}
                                                    min={1}
                                                    onChange={(_, value) => updateDomain(domainIndex, 'priority', value)}
                                                >
                                                    <NumberInputField />
                                                    <NumberInputStepper>
                                                        <NumberIncrementStepper />
                                                        <NumberDecrementStepper />
                                                    </NumberInputStepper>
                                                </NumberInput>
                                            </FormControl>
                                        </HStack>

                                        <Divider />

                                        <HStack justify="space-between">
                                            <Text fontSize="xs" fontWeight="semibold" color="gray.700">
                                                Smart Rules ({domain.rules?.length || 0})
                                            </Text>
                                            <Button
                                                size="xs"
                                                leftIcon={<Icon as={FiPlus} />}
                                                onClick={() => addRule(domainIndex)}
                                                colorScheme="blue"
                                                variant="outline"
                                            >
                                                Add Rule
                                            </Button>
                                        </HStack>

                                        {domain.rules?.map((rule, ruleIndex) => (
                                            <Box
                                                key={ruleIndex}
                                                p={2}
                                                borderRadius="md"
                                                bg="white"
                                                border="1px solid"
                                                borderColor="gray.300"
                                            >
                                                <VStack spacing={2} align="stretch">
                                                    <HStack justify="space-between">
                                                        <Select
                                                            size="xs"
                                                            value={rule.type || 'path'}
                                                            onChange={(e) => updateRule(domainIndex, ruleIndex, 'type', e.target.value)}
                                                            w="120px"
                                                        >
                                                            <option value="path">Path</option>
                                                            <option value="subdomain">Subdomain</option>
                                                            <option value="regex">Regex</option>
                                                            <option value="hostname">Hostname</option>
                                                            <option value="full">Full URL</option>
                                                        </Select>
                                                        <Select
                                                            size="xs"
                                                            value={rule.color || domain.color}
                                                            onChange={(e) => updateRule(domainIndex, ruleIndex, 'color', e.target.value)}
                                                            w="100px"
                                                        >
                                                            {COLOR_OPTIONS.map(color => (
                                                                <option key={color} value={color}>{color}</option>
                                                            ))}
                                                        </Select>
                                                        <Button
                                                            size="xs"
                                                            variant="ghost"
                                                            colorScheme="red"
                                                            onClick={() => removeRule(domainIndex, ruleIndex)}
                                                        >
                                                            <Icon as={FiX} />
                                                        </Button>
                                                    </HStack>

                                                    {rule.type === 'path' && (
                                                        <>
                                                            <FormControl size="xs">
                                                                <FormLabel fontSize="xs">Group Name</FormLabel>
                                                                <Input
                                                                    size="xs"
                                                                    value={rule.name || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'name', e.target.value)}
                                                                    placeholder="Group Name (e.g., Documentation)"
                                                                />
                                                            </FormControl>

                                                            <FormControl size="sm">
                                                                <FormLabel fontSize="xs">Path Pattern</FormLabel>
                                                                <Input
                                                                    size="xs"
                                                                    value={rule.pathPattern || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'pathPattern', e.target.value)}
                                                                    placeholder="Path Pattern (e.g., /docs/*)"
                                                                />
                                                                <FormHelperText fontSize="xs">
                                                                    Use * for wildcards (e.g., /docs/*, /blog/*)
                                                                </FormHelperText>
                                                            </FormControl>
                                                        </>
                                                    )}

                                                    {rule.type === 'subdomain' && (
                                                        <>
                                                            <FormControl size="xs">
                                                                <FormLabel fontSize="xs">Group Name</FormLabel>
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Group Name (e.g., API Docs)"
                                                                    value={rule.name || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'name', e.target.value)}
                                                                />
                                                            </FormControl>

                                                            <FormControl size="sm">
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Subdomain (e.g., docs, api, or * for any)"
                                                                    value={rule.subdomain || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'subdomain', e.target.value)}
                                                                />
                                                                <FormHelperText fontSize="xs">
                                                                    Enter subdomain name or * for any subdomain
                                                                </FormHelperText>
                                                            </FormControl>
                                                        </>
                                                    )}

                                                    {rule.type === 'regex' && (
                                                        <>
                                                            <FormControl size="sm">
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Group Name"
                                                                    value={rule.name || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'name', e.target.value)}
                                                                />
                                                            </FormControl>

                                                            <FormControl size="sm">
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Regex Pattern (e.g., /blog/.*)"
                                                                    value={rule.regexPattern || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'regexPattern', e.target.value)}
                                                                />
                                                            </FormControl>

                                                            <FormControl size="sm">
                                                                <HStack size="sm">
                                                                    <Checkbox
                                                                        size="sm"
                                                                        isChecked={rule.useCaptureGroup || false}
                                                                        onChange={(e) => updateRule(domainIndex, ruleIndex, 'useCaptureGroup', e.target.checked)}
                                                                    >
                                                                        <Text fontSize="xs">Use capture group</Text>
                                                                    </Checkbox>
                                                                </HStack>
                                                                <FormHelperText fontSize="xs">
                                                                    Use regex to match URLs. Use capture groups for dynamic names.
                                                                </FormHelperText>
                                                            </FormControl>
                                                        </>
                                                    )}

                                                    {rule.type === 'hostname' && (
                                                        <>
                                                            <FormControl size="sm">
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Group Name"
                                                                    value={rule.name || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'name', e.target.value)}
                                                                />
                                                            </FormControl>

                                                            <FormControl size="sm">
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Hostname Pattern (e.g., *.example.com)"
                                                                    value={rule.hostnamePattern || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'hostnamePattern', e.target.value)}
                                                                />
                                                                <FormHelperText fontSize="xs">
                                                                    Match by hostname pattern
                                                                </FormHelperText>
                                                            </FormControl>
                                                        </>
                                                    )}

                                                    {rule.type === 'full' && (
                                                        <>
                                                            <FormControl size="sm">
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Group Name"
                                                                    value={rule.name || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'name', e.target.value)}
                                                                />
                                                            </FormControl>

                                                            <FormControl size="sm">
                                                                <Input
                                                                    size="xs"
                                                                    placeholder="Full URL Pattern (e.g., https://example.com/blog/*)"
                                                                    value={rule.urlPattern || ''}
                                                                    onChange={(e) => updateRule(domainIndex, ruleIndex, 'urlPattern', e.target.value)}
                                                                />
                                                                <FormHelperText fontSize="xs">
                                                                    Match full URL pattern
                                                                </FormHelperText>
                                                            </FormControl>
                                                        </>
                                                    )}
                                                </VStack>
                                            </Box>
                                        ))}
                                    </VStack>
                                </Collapse>
                            </VStack>
                        </Box>
                    ))
                    }
                </VStack >

                <Divider />

                <HStack>
                    <Button
                        flex={1}
                        leftIcon={<Icon as={FiSave} />}
                        onClick={saveDomains}
                        isLoading={loading}
                        colorScheme="blue"
                        size="sm"
                    >
                        Save
                    </Button>
                    <Button flex={1} variant="outline" onClick={onClose} size="sm">
                        Cancel
                    </Button>
                </HStack>
            </VStack >
        </Box >
    );
}