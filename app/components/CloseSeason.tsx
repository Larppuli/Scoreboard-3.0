'use client';

import { useState } from 'react';
import { Card, Text, Button, Stack, Group, ThemeIcon } from '@mantine/core';
import { IconCalendarRepeat, IconCheck, IconAlertCircle } from '@tabler/icons-react';

export default function CloseSeason() {
  const [loading, setLoading] = useState(false);
  const [responseState, setResponseState] = useState<{ success: boolean; message: string } | null>(null);

  const handleRunRollover = async () => {
    if (!confirm('Are you sure you want to test run the season rollover for dev?')) return;

    setLoading(true);
    setResponseState(null);

    try {
      const response = await fetch('/api/cron/check-seasons', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${process.env.CRON_SECRET}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to run season rollover');
      }

      const successMsg = `Success! Closed ${data.results?.[0]?.closedSeasons?.length || 0} season(s). New season ID: ${data.results?.[0]?.newSeason?.id || data.newSeason?.devId || 'N/A'}`;
      setResponseState({ success: true, message: successMsg });
    } catch (err: any) {
      setResponseState({ success: false, message: err.message || 'Error occurred' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card withBorder shadow="sm" radius="md" p="md" maw={400} mt={25}>
      <Stack gap="xs">
        <div>
          <Text fw={600} size="sm">Season Rollover Control</Text>
          <Text size="xs" c="dimmed">
            Manually trigger the season closing and creation cron job for testing.
          </Text>
        </div>

        <Button
          onClick={handleRunRollover}
          loading={loading}
          variant="light"
          color="blue"
          fullWidth
          leftSection={<IconCalendarRepeat size={16} />}
        >
          Run Season Rollover (Dev)
        </Button>

        {responseState && (
          <Group 
            gap="xs" 
            mt={4} 
            p="xs" 
            bg={responseState.success ? 'teal.0' : 'red.0'} 
            style={{ borderRadius: 'var(--mantine-radius-sm)' }}
            wrap="nowrap"
          >
            <ThemeIcon 
              size="sm" 
              color={responseState.success ? 'teal' : 'red'} 
              variant="light"
              style={{ flexShrink: 0 }}
            >
              {responseState.success ? <IconCheck size={14} /> : <IconAlertCircle size={14} />}
            </ThemeIcon>
            <Text 
              size="xs" 
              c={responseState.success ? 'teal.9' : 'red.9'} 
              fw={500} 
              style={{ wordBreak: 'break-all' }}
            >
              {responseState.message}
            </Text>
          </Group>
        )}
      </Stack>
    </Card>
  );
}