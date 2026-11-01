'use client';

import { useState } from 'react';
import { Button, Text, Stack, Paper, Group, ThemeIcon } from '@mantine/core';
import { IconTrophy, IconCheck, IconAlertCircle } from '@tabler/icons-react';

export function CloseBetsButton() {
  const [loading, setLoading] = useState(false);
  const [responseState, setResponseState] = useState<{ success: boolean; message: string } | null>(null);

  const handleSettle = async () => {
    setLoading(true);
    setResponseState(null);

    try {
      const response = await fetch('/api/cron/close-bets', {
        method: 'GET',
      });
      const data = await response.json();

      if (response.ok && data.success) {
        setResponseState({ 
          success: true, 
          message: data.message || 'Season bets settled successfully!' 
        });
      } else {
        setResponseState({ 
          success: false, 
          message: data.error || data.message || 'Failed to settle bets.' 
        });
      }
    } catch (err) {
      console.error(err);
      setResponseState({ 
        success: false, 
        message: 'Network or server error occurred.' 
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper withBorder p="md" radius="md" shadow="sm">
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <div>
            <Text fw={600} size="sm">Bet Closure</Text>
            <Text size="xs" c="dimmed">
              Evaluates active season bets against final standings and reconciles user balances.
            </Text>
          </div>
          <Button
            onClick={handleSettle}
            loading={loading}
            color="red"
            variant="light"
            leftSection={<IconTrophy size={16} />}
          >
            Settle Bets
          </Button>
        </Group>

        {responseState && (
          <Group 
            gap="xs" 
            mt={4} 
            p="xs" 
            bg={responseState.success ? 'teal.0' : 'red.0'} 
            style={{ borderRadius: 'var(--mantine-radius-sm)' }}
          >
            <ThemeIcon 
              size="sm" 
              color={responseState.success ? 'teal' : 'red'} 
              variant="light"
            >
              {responseState.success ? <IconCheck size={14} /> : <IconAlertCircle size={14} />}
            </ThemeIcon>
            <Text size="xs" c={responseState.success ? 'teal.9' : 'red.9'} fw={500}>
              {responseState.message}
            </Text>
          </Group>
        )}
      </Stack>
    </Paper>
  );
}