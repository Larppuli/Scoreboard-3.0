'use client';

import { useState } from 'react';
import {
  Stack,
  Paper,
  Text,
  Textarea,
  Group,
  Button,
  Card,
  Avatar,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconSend } from '@tabler/icons-react';
import { doc, updateDoc, arrayUnion, Timestamp } from 'firebase/firestore';

import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { Comment, SeasonCommentsProps } from '@/app/types';

// Helper function to format timestamp/date display
function formatCommentDate(createdAt: Timestamp | { toDate: () => Date } | string | number | undefined): string {
  if (!createdAt) return '';
  
  let date: Date;
  if (typeof createdAt === 'object' && 'toDate' in createdAt && typeof createdAt.toDate === 'function') {
    date = createdAt.toDate();
  } else {
    date = new Date(createdAt as string | number);
  }

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SeasonComments({
  seasonId,
  comments = [],
  onCommentAdded,
}: SeasonCommentsProps) {
  const { user: currentUser } = useAuth();
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  const handleSubmitComment = async () => {
    if (!commentText.trim() || !currentUser) return;

    setSubmitting(true);
    try {
      const newComment: Comment = {
        userId: currentUser.id,
        userName: currentUser.displayName || 'Anonymous Player',
        text: commentText.trim(),
        createdAt: Timestamp.now(),
      };

      const seasonCollection = environment === 'development' ? 'seasons_dev' : 'seasons';
      const seasonRef = doc(db, seasonCollection, seasonId);
      await updateDoc(seasonRef, {
        comments: arrayUnion(newComment),
      });

      onCommentAdded(newComment);
      setCommentText('');

      notifications.show({
        title: 'Comment posted',
        message: 'Your comment has been added to this season.',
        color: 'green',
      });
    } catch (err) {
      console.error('Failed to post comment', err);
      notifications.show({
        title: 'Error',
        message: 'Failed to post comment. Please try again.',
        color: 'red',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack gap="lg">
      {/* Comment Input Card */}
      <Paper
        withBorder
        p="md"
        radius="md"
        bg="var(--mantine-color-dark-8)"
        style={{ borderColor: 'var(--mantine-color-dark-5)' }}
      >
        <Stack gap="xs">
          <Text size="sm" fw={700} c="white">
            Leave a Comment
          </Text>
          <Textarea
            placeholder="Share your thoughts on this season..."
            value={commentText}
            onChange={(e) => setCommentText(e.currentTarget.value)}
            minRows={2}
            autosize
            maxRows={4}
            bg="var(--mantine-color-dark-9)"
          />
          <Group justify="flex-end">
            <Button
              leftSection={<IconSend size={14} />}
              size="xs"
              color="blue"
              loading={submitting}
              disabled={!commentText.trim()}
              onClick={handleSubmitComment}
            >
              Post Comment
            </Button>
          </Group>
        </Stack>
      </Paper>

      {/* Comments List */}
      <Stack gap="xs">
        {comments.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl" size="md">
            No comments yet. Be the first to leave one!
          </Text>
        ) : (
          comments
            .slice()
            .reverse() // Display newest first
            .map((comment, index) => (
              <Card
                key={`${comment.userId}-${index}`}
                withBorder
                padding="sm"
                radius="md"
                bg="var(--mantine-color-dark-8)"
                style={{ borderColor: 'var(--mantine-color-dark-5)' }}
              >
                <Group justify="space-between" align="flex-start" mb={4}>
                  <Group gap="xs">
                    <Avatar size="xs" radius="xl" color="blue">
                      {comment.userName?.charAt(0) || '?'}
                    </Avatar>
                    <Text size="sm" fw={700} c="white">
                      {comment.userName}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed">
                    {formatCommentDate(comment.createdAt)}
                  </Text>
                </Group>
                <Text size="sm" c="gray.3" pl={32}>
                  {comment.text}
                </Text>
              </Card>
            ))
        )}
      </Stack>
    </Stack>
  );
}