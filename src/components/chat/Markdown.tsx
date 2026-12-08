import React, { memo, useMemo } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { lexer, type Token, type Tokens } from 'marked';
import { Colors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';

/**
 * Renders the Markdown in Hetu's replies (bold, lists, headings, code, quotes, tables, links)
 * as native text. Parsing uses marked's lexer only; rendering is ours, so it matches the
 * app's theme and needs no web view or native module.
 */

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** Only links that open in a browser or mail app; a reply must not trigger other app schemes. */
const SAFE_LINK = /^(https?:|mailto:)/i;

function openLink(href: string) {
  if (SAFE_LINK.test(href)) Linking.openURL(href).catch(() => {});
}

function Inline({ tokens }: { tokens: Token[] | undefined }): React.ReactNode {
  if (!tokens) return null;
  return tokens.map((token, i) => {
    switch (token.type) {
      case 'strong':
        return <Text key={i} style={styles.strong}><Inline tokens={token.tokens} /></Text>;
      case 'em':
        return <Text key={i} style={styles.em}><Inline tokens={token.tokens} /></Text>;
      case 'del':
        return <Text key={i} style={styles.del}><Inline tokens={token.tokens} /></Text>;
      case 'codespan':
        return <Text key={i} style={styles.codespan}>{token.text}</Text>;
      case 'link':
        return (
          <Text key={i} style={styles.link} onPress={() => openLink(token.href)} accessibilityRole="link">
            <Inline tokens={token.tokens} />
          </Text>
        );
      case 'image':
        return (
          <Text key={i} style={styles.link} onPress={() => openLink(token.href)} accessibilityRole="link">
            {token.text || token.href}
          </Text>
        );
      case 'br':
        return '\n';
      case 'text':
        return token.tokens ? <Inline key={i} tokens={token.tokens} /> : token.text;
      case 'checkbox':
        return null;
      default:
        // escape, html and anything new: show what the model wrote
        return 'text' in token && typeof token.text === 'string' ? token.text : token.raw;
    }
  });
}

function Blocks({ tokens, textStyle }: { tokens: Token[]; textStyle: TextStyle[] }) {
  const blocks = tokens.filter((t) => t.type !== 'space' && t.type !== 'def' && t.type !== 'checkbox');
  return (
    <>
      {blocks.map((token, i) => (
        <Block key={i} token={token} textStyle={textStyle} />
      ))}
    </>
  );
}

function Block({ token, textStyle }: { token: Token; textStyle: TextStyle[] }) {
  switch (token.type) {
    case 'paragraph':
    case 'text':
      return (
        <Text style={textStyle}>
          {'tokens' in token && token.tokens ? <Inline tokens={token.tokens} /> : token.text}
        </Text>
      );

    case 'heading':
      return (
        <Text style={[...textStyle, styles.heading, token.depth <= 2 && styles.headingLarge]}>
          <Inline tokens={token.tokens} />
        </Text>
      );

    case 'list':
      return <List list={token as Tokens.List} textStyle={textStyle} />;

    case 'code':
      return (
        <View style={styles.codeBlock}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Text style={styles.codeText}>{token.text}</Text>
          </ScrollView>
        </View>
      );

    case 'blockquote':
      return (
        <View style={styles.quote}>
          <Blocks tokens={token.tokens ?? []} textStyle={[...textStyle, styles.quoteText]} />
        </View>
      );

    case 'hr':
      return <View style={styles.hr} />;

    case 'table':
      return <Table table={token as Tokens.Table} textStyle={textStyle} />;

    default:
      // html and anything new: show what the model wrote
      return <Text style={textStyle}>{token.raw.trim()}</Text>;
  }
}

function List({ list, textStyle }: { list: Tokens.List; textStyle: TextStyle[] }) {
  const start = typeof list.start === 'number' ? list.start : 1;
  return (
    <View style={styles.list}>
      {list.items.map((item, i) => {
        const marker = item.task ? (item.checked ? '☑' : '☐') : list.ordered ? `${start + i}.` : '•';
        return (
          <View key={i} style={styles.listItem}>
            <Text style={[...textStyle, styles.marker, list.ordered && styles.markerOrdered]}>{marker}</Text>
            <View style={styles.listBody}>
              <Blocks tokens={item.tokens} textStyle={textStyle} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Table({ table, textStyle }: { table: Tokens.Table; textStyle: TextStyle[] }) {
  const rows = [table.header, ...table.rows];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.table}>
        {rows.map((row, r) => (
          <View key={r} style={[styles.tableRow, r > 0 && styles.tableRowBorder]}>
            {row.map((cell, c) => (
              <View key={c} style={styles.tableCell}>
                <Text style={[...textStyle, r === 0 && styles.strong]}>
                  <Inline tokens={cell.tokens} />
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Whether a reply has blocks (code, tables) that need the bubble's full width to scroll in. */
export function hasWideBlocks(content: string): boolean {
  return /```|^\s*\|.*\|\s*$/m.test(content);
}

interface MarkdownProps {
  content: string;
  style?: TextStyle;
}

export const Markdown = memo(function Markdown({ content, style }: MarkdownProps) {
  const tokens = useMemo(() => {
    try {
      return lexer(content, { gfm: true, breaks: true });
    } catch {
      return null;
    }
  }, [content]);

  const textStyle = useMemo(() => [styles.text, style ?? {}], [style]);

  if (!tokens) return <Text style={textStyle}>{content}</Text>;
  return (
    <View style={styles.root}>
      <Blocks tokens={tokens} textStyle={textStyle} />
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: Spacing.sm },
  text: { fontSize: FontSize.md, lineHeight: 22, color: Colors.text.primary },

  strong: { fontWeight: FontWeight.bold },
  em: { fontStyle: 'italic' },
  del: { textDecorationLine: 'line-through' },
  link: { color: Colors.teal[300], textDecorationLine: 'underline' },
  codespan: {
    fontFamily: MONO,
    fontSize: FontSize.sm,
    color: Colors.teal[100],
    backgroundColor: 'rgba(255,255,255,0.07)',
  },

  heading: { fontWeight: FontWeight.bold, marginTop: Spacing.xs },
  headingLarge: { fontSize: FontSize.lg, lineHeight: 24 },

  list: { gap: Spacing.xs },
  listItem: { flexDirection: 'row', gap: Spacing.sm },
  marker: { color: Colors.teal[300], minWidth: 10 },
  markerOrdered: { minWidth: 18, fontWeight: FontWeight.semibold },
  listBody: { flex: 1, gap: Spacing.xs },

  codeBlock: {
    backgroundColor: Colors.bg.primary,
    borderRadius: BorderRadius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.bg.border,
    padding: Spacing.sm + 2,
  },
  codeText: { fontFamily: MONO, fontSize: FontSize.sm, lineHeight: 19, color: Colors.text.primary },

  quote: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.teal[600],
    paddingLeft: Spacing.sm + 2,
    gap: Spacing.xs,
  },
  quoteText: { color: Colors.text.secondary },

  hr: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.bg.border, marginVertical: Spacing.xs },

  table: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.bg.border,
    borderRadius: BorderRadius.sm,
  },
  tableRow: { flexDirection: 'row' },
  tableRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.bg.border },
  tableCell: { width: 140, padding: Spacing.sm },
});
