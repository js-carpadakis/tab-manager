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
} from '@chakra-ui/react';
import { FiSettings, FiX, FiPlus, FiSave } from 'react-icons/fi';

export function Settings({ onClose, onSave }) {
  const [domains, setDomains] = useState([]);
  const [newDomain, setNewDomain] = useState('');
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
        // Default domains
        const defaults = [
          { pattern: 'https://developer.chrome.com/*', name: 'Chrome Docs', color: 'blue' },
          { pattern: 'https://cursor.com/*', name: 'Cursor', color: 'green' },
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

    // Validate URL pattern
    try {
      const urlPattern = newDomain.trim();
      if (!urlPattern.includes('://')) {
        throw new Error('URL must include protocol (https:// or http://)');
      }
      
      // Extract domain name for display
      const urlObj = new URL(urlPattern.replace('/*', ''));
      const domainName = urlObj.hostname.replace('www.', '');
      const name = domainName.split('.')[0].charAt(0).toUpperCase() + domainName.split('.')[0].slice(1);

      const newDomainObj = {
        pattern: urlPattern.endsWith('/*') ? urlPattern : urlPattern + '/*',
        name: name,
        color: 'blue', // Default color
      };

      setDomains([...domains, newDomainObj]);
      setNewDomain('');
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
  };

  const saveDomains = async () => {
    setLoading(true);
    try {
      // Request permissions for all domains
      const patterns = domains.map(d => d.pattern);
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

      await chrome.storage.sync.set({ domains });
      toast({
        title: 'Settings saved',
        description: `Saved ${domains.length} domain(s)`,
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
    <Box w="400px" maxH="600px" p={4}>
      <VStack spacing={4} align="stretch">
        <HStack justify="space-between" align="center">
          <HStack>
            <Icon as={FiSettings} color="blue.600" />
            <Heading size="md" color="blue.600">
              Settings
            </Heading>
          </HStack>
          <Button size="sm" variant="ghost" onClick={onClose}>
            <Icon as={FiX} />
          </Button>
        </HStack>

        <Box>
          <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
            Domains to Group
          </Text>
          <Text fontSize="xs" color="gray.500" mb={3}>
            Add URL patterns to group tabs. Use * for wildcards (e.g., https://example.com/*)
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

          <VStack spacing={2} align="stretch" maxH="300px" overflowY="auto">
            {domains.map((domain, index) => (
              <Box
                key={index}
                p={3}
                borderRadius="md"
                bg="gray.50"
                border="1px solid"
                borderColor="gray.200"
              >
                <HStack justify="space-between">
                  <VStack align="start" spacing={1} flex={1}>
                    <HStack>
                      <Badge colorScheme={domain.color} size="sm">
                        {domain.name}
                      </Badge>
                    </HStack>
                    <Text fontSize="xs" color="gray.600" wordBreak="break-all">
                      {domain.pattern}
                    </Text>
                  </VStack>
                  <Button
                    size="xs"
                    variant="ghost"
                    colorScheme="red"
                    onClick={() => removeDomain(index)}
                  >
                    <Icon as={FiX} />
                  </Button>
                </HStack>
              </Box>
            ))}
          </VStack>
        </Box>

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
      </VStack>
    </Box>
  );
}