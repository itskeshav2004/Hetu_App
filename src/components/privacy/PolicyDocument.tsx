import React, { useRef } from 'react';
import {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Colors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import {
  PRIVACY_POLICY_SECTIONS,
  PRIVACY_POLICY_SUMMARY,
  PRIVACY_POLICY_UPDATED,
  type PolicyBlock,
} from '../../content/privacyPolicy';
import {
  IMPORTANT_NOTICE_INTRO,
  IMPORTANT_NOTICE_POINTS,
  IMPORTANT_NOTICE_TITLE,
} from '../../content/importantNotice';

/** How close to the very end counts as having reached it (px); scroll positions are fractional. */
const END_TOLERANCE = 24;

/** "a **b** c" → "a ", bold "b", " c" */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) =>
        i % 2 === 1 ? (
          <Text key={i} style={styles.bold}>
            {part}
          </Text>
        ) : (
          part
        )
      )}
    </>
  );
}

function Block({ block }: { block: PolicyBlock }) {
  switch (block.type) {
    case 'subheading':
      return <Text style={styles.subheading}>{block.text}</Text>;
    case 'paragraph':
      return (
        <Text style={styles.paragraph}>
          <Rich text={block.text} />
        </Text>
      );
    case 'list':
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.listItem}>
              <Text style={styles.bullet}>{'•'}</Text>
              <Text style={styles.listText}>
                <Rich text={item} />
              </Text>
            </View>
          ))}
        </View>
      );
    case 'providers':
      return (
        <View style={styles.list}>
          {block.rows.map((row) => (
            <View key={row.name} style={styles.providerCard}>
              <Text style={styles.providerName}>{row.name}</Text>
              <Text style={styles.providerLabel}>What it does</Text>
              <Text style={styles.listText}>{row.purpose}</Text>
              <Text style={styles.providerLabel}>What it receives</Text>
              <Text style={styles.listText}>{row.receives}</Text>
            </View>
          ))}
        </View>
      );
  }
}

interface PolicyDocumentProps {
  /**
   * Called once, when the reader has scrolled to the end (or straight away if the whole
   * policy fits on the screen).
   */
  onReachedEnd?: () => void;
}

/** The privacy policy as a scrolling page. */
export function PolicyDocument({ onReachedEnd }: PolicyDocumentProps) {
  const viewport = useRef(0);
  const content = useRef(0);
  const offset = useRef(0);
  const reached = useRef(false);

  function check() {
    if (reached.current || viewport.current === 0 || content.current === 0) return;
    if (offset.current + viewport.current >= content.current - END_TOLERANCE) {
      reached.current = true;
      onReachedEnd?.();
    }
  }

  function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    offset.current = e.nativeEvent.contentOffset.y;
    // Take the sizes from the event as well, in case a layout event has not arrived yet
    viewport.current = e.nativeEvent.layoutMeasurement.height;
    content.current = e.nativeEvent.contentSize.height;
    check();
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      onScroll={handleScroll}
      scrollEventThrottle={16}
      onLayout={(e: LayoutChangeEvent) => {
        viewport.current = e.nativeEvent.layout.height;
        check();
      }}
      onContentSizeChange={(_w, h) => {
        content.current = h;
        check();
      }}
      showsVerticalScrollIndicator
      persistentScrollbar
    >
      <Text style={styles.title}>Privacy Policy</Text>
      <Text style={styles.updated}>Last updated: {PRIVACY_POLICY_UPDATED}</Text>

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>The short version</Text>
        {PRIVACY_POLICY_SUMMARY.map((item, i) => (
          <View key={i} style={styles.listItem}>
            <Text style={styles.bullet}>{'•'}</Text>
            <Text style={styles.listText}>{item}</Text>
          </View>
        ))}
      </View>

      {PRIVACY_POLICY_SECTIONS.map((section) => (
        <View key={section.title}>
          <Text style={styles.heading}>{section.title}</Text>
          {section.blocks.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </View>
      ))}

      <View style={styles.notice} accessibilityRole="summary">
        <Text style={styles.noticeTitle}>{IMPORTANT_NOTICE_TITLE}</Text>
        <Text style={styles.noticeText}>{IMPORTANT_NOTICE_INTRO}</Text>
        {IMPORTANT_NOTICE_POINTS.map((point) => (
          <Text key={point.label} style={styles.noticeText}>
            <Text style={styles.bold}>{point.label}</Text> {point.text}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.xl },
  title: { color: Colors.white, fontSize: FontSize.xxl, fontWeight: FontWeight.bold },
  updated: { color: Colors.text.tertiary, fontSize: FontSize.sm, marginTop: Spacing.xs, marginBottom: Spacing.md },
  summary: {
    backgroundColor: Colors.bg.secondary,
    borderColor: Colors.bg.border,
    borderLeftColor: Colors.teal[400],
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  summaryTitle: { color: Colors.text.primary, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  heading: {
    color: Colors.white,
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  subheading: {
    color: Colors.text.primary,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.semibold,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  paragraph: { color: Colors.text.secondary, fontSize: FontSize.md, lineHeight: 23, marginBottom: Spacing.sm },
  bold: { color: Colors.text.primary, fontWeight: FontWeight.bold },
  list: { gap: Spacing.sm, marginBottom: Spacing.sm },
  listItem: { flexDirection: 'row', gap: Spacing.sm },
  bullet: { color: Colors.teal[400], fontSize: FontSize.md, lineHeight: 23 },
  listText: { flex: 1, color: Colors.text.secondary, fontSize: FontSize.md, lineHeight: 23 },
  notice: {
    backgroundColor: Colors.bg.secondary,
    borderColor: Colors.sattva.main,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  noticeTitle: { color: Colors.sattva.main, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  noticeText: { color: Colors.text.secondary, fontSize: FontSize.md, lineHeight: 23 },
  providerCard: {
    backgroundColor: Colors.bg.secondary,
    borderColor: Colors.bg.border,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
  },
  providerName: { color: Colors.text.primary, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  providerLabel: {
    color: Colors.teal[400],
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Spacing.sm,
    marginBottom: 2,
  },
});
