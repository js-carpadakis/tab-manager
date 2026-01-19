import { useState, useEffect } from 'react';
import {
  ChakraProvider,
  Box,
  Heading,
  Button,
  List,
  ListItem,
  Text,
  VStack,
  HStack,
  Icon,
  Spinner,
  useToast,
  Badge,
} from '@chakra-ui/react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiFolder, FiExternalLink, FiRefreshCw, FiSettings } from 'react-icons/fi';
import { theme } from './theme';
import { Settings } from './Settings';

const MotionListItem = motion(ListItem);

// Helper function to determine group name and category from URL based on user domains
const getTabGroupInfo = (url, domains = []) => {
  try {
    const urlObj = new URL(url);
    
    // Check if URL matches any user-defined domain pattern
    for (const domain of domains) {
      const pattern = domain.pattern.replace(/\*/g, '.*');
      const regex = new RegExp(`^${pattern}$`);
      if (regex.test(url)) {
        return {
          name: domain.name,
          category: domain.pattern,
          color: domain.color || 'blue',
        };
      }
    }
    
    // Fallback: extract domain name
    const hostname = urlObj.hostname.replace('www.', '');
    const domainName = hostname.split('.')[0];
    const name = domainName.charAt(0).toUpperCase() + domainName.slice(1);
    
    return { name, category: hostname, color: 'gray' };
  } catch {
    return { name: 'Other', category: 'other', color: 'gray' };
  }
};

function App() {
  const [tabs, setTabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [domains, setDomains] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const toast = useToast();

  useEffect(() => {
    loadDomains();
  }, []);

  useEffect(() => {
    if (domains.length > 0) {
      loadTabs();
    }
  }, [domains]);

  const loadDomains = async () => {
    try {
      const result = await chrome.storage.sync.get(['domains']);
      if (result.domains && result.domains.length > 0) {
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
      console.error('Error loading domains:', error);
    }
  };

  const loadTabs = async () => {
    if (domains.length === 0) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const patterns = domains.map(d => d.pattern);
      const tabsData = await chrome.tabs.query({
        url: patterns,
      });

      const collator = new Intl.Collator();
      tabsData.sort((a, b) => collator.compare(a.title, b.title));

      setTabs(tabsData);
    } catch (error) {
      toast({
        title: 'Error loading tabs',
        description: error.message,
        status: 'error',
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTabClick = async (tab) => {
    try {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      window.close();
    } catch (error) {
      toast({
        title: 'Error switching tab',
        description: error.message,
        status: 'error',
        duration: 3000,
      });
    }
  };

  const handleGroupTabs = async () => {
    try {
      if (tabs.length === 0) return;

      // Group tabs by category
      const tabsByCategory = {};
      tabs.forEach((tab) => {
        const { category } = getTabGroupInfo(tab.url, domains);
        if (!tabsByCategory[category]) {
          tabsByCategory[category] = [];
        }
        tabsByCategory[category].push(tab);
      });

      // Create a group for each category
      const groupPromises = Object.entries(tabsByCategory).map(
        async ([category, categoryTabs]) => {
          const tabIds = categoryTabs.map(({ id }) => id);
          if (tabIds.length > 0) {
            const groupId = await chrome.tabs.group({ tabIds });
            const { name } = getTabGroupInfo(categoryTabs[0].url, domains);
            await chrome.tabGroups.update(groupId, { title: name });
            return { category, name, count: tabIds.length };
          }
          return null;
        }
      );

      const results = await Promise.all(groupPromises);
      const successfulGroups = results.filter((r) => r !== null);

      toast({
        title: 'Tabs grouped successfully',
        description: `Created ${successfulGroups.length} group(s)`,
        status: 'success',
        duration: 3000,
      });
    } catch (error) {
      toast({
        title: 'Error grouping tabs',
        description: error.message,
        status: 'error',
        duration: 3000,
      });
    }
  };

  const handleSettingsSave = (newDomains) => {
    setDomains(newDomains);
    loadTabs();
  };

  if (showSettings) {
    return (
      <ChakraProvider theme={theme}>
        <Settings
          onClose={() => setShowSettings(false)}
          onSave={handleSettingsSave}
        />
      </ChakraProvider>
    );
  }

  // Organize tabs by category for display
  const tabsByCategory = {};
  tabs.forEach((tab) => {
    const { category } = getTabGroupInfo(tab.url, domains);
    if (!tabsByCategory[category]) {
      tabsByCategory[category] = [];
    }
    tabsByCategory[category].push(tab);
  });

  return (
    <ChakraProvider theme={theme}>
      <Box w="400px" maxH="600px" p={4}>
        <VStack spacing={4} align="stretch">
          <HStack justify="space-between" align="center">
            <Heading size="md" color="blue.600">
              Tab Manager
            </Heading>
            <HStack>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowSettings(true)}
                leftIcon={<Icon as={FiSettings} />}
              >
                Settings
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={loadTabs}
                isLoading={loading}
                leftIcon={<Icon as={FiRefreshCw} />}
              >
                Refresh
              </Button>
            </HStack>
          </HStack>

          <Button
            colorScheme="blue"
            leftIcon={<Icon as={FiFolder} />}
            onClick={handleGroupTabs}
            isDisabled={tabs.length === 0}
            size="sm"
          >
            Group Tabs ({tabs.length})
          </Button>

          {loading ? (
            <Box textAlign="center" py={8}>
              <Spinner size="lg" color="blue.500" />
            </Box>
          ) : tabs.length === 0 ? (
            <Box textAlign="center" py={8}>
              <Text color="gray.500">
                {domains.length === 0
                  ? 'No domains configured. Click Settings to add domains.'
                  : 'No matching tabs found'}
              </Text>
            </Box>
          ) : (
            <Box overflowY="auto" maxH="400px">
              {Object.entries(tabsByCategory).map(([category, categoryTabs]) => {
                const { name, color } = getTabGroupInfo(categoryTabs[0].url, domains);
                return (
                  <Box key={category} mb={4}>
                    <HStack mb={2} px={2}>
                      <Text fontSize="xs" fontWeight="bold" color="gray.600" textTransform="uppercase">
                        {name}
                      </Text>
                      <Badge colorScheme={color} size="sm">
                        {categoryTabs.length}
                      </Badge>
                    </HStack>
                    <List spacing={2}>
                      <AnimatePresence>
                        {categoryTabs.map((tab, index) => {
                          const title = tab.title.split('-')[0].trim();
                          let pathname = '';
                          try {
                            pathname = new URL(tab.url).pathname;
                          } catch {}

                          return (
                            <MotionListItem
                              key={tab.id}
                              initial={{ opacity: 0, y: -10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -20 }}
                              transition={{ duration: 0.2, delay: index * 0.05 }}
                            >
                              <Box
                                as="button"
                                w="100%"
                                p={3}
                                borderRadius="md"
                                bg={index % 2 === 0 ? 'gray.50' : 'white'}
                                transition="all 0.2s"
                                textAlign="left"
                                onClick={() => handleTabClick(tab)}
                                borderLeft="3px solid"
                                borderColor="transparent"
                                _hover={{
                                  bg: 'blue.50',
                                  transform: 'translateX(4px)',
                                  borderColor: 'blue.500',
                                }}
                              >
                                <HStack spacing={2} align="start">
                                  <Icon
                                    as={FiExternalLink}
                                    color="gray.400"
                                    mt={1}
                                    flexShrink={0}
                                  />
                                  <VStack align="start" spacing={1} flex={1}>
                                    <Text
                                      fontWeight="semibold"
                                      fontSize="sm"
                                      color="gray.800"
                                      noOfLines={1}
                                    >
                                      {title}
                                    </Text>
                                    <Text
                                      fontSize="xs"
                                      color="gray.500"
                                      noOfLines={1}
                                    >
                                      {pathname || tab.url}
                                    </Text>
                                  </VStack>
                                </HStack>
                              </Box>
                            </MotionListItem>
                          );
                        })}
                      </AnimatePresence>
                    </List>
                  </Box>
                );
              })}
            </Box>
          )}
        </VStack>
      </Box>
    </ChakraProvider>
  );
}

export default App;