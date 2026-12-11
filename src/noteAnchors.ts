import { unified } from 'unified';
import remarkParse from 'remark-parse';

export type NoteSection = { id: string; text: string };

type MdastNode = {
  type: string;
  depth?: number;
  value?: string;
  children?: MdastNode[];
  data?: { hProperties?: { id?: string } };
};

function plainText(node: MdastNode): string {
  if (typeof node.value === 'string' && !node.children) return node.value;
  return (node.children ?? []).map(plainText).join('');
}

function assignAnchors(tree: MdastNode): NoteSection[] {
  const sections: NoteSection[] = [];
  for (const node of tree.children ?? []) {
    if (node.type !== 'heading' || node.depth !== 2) continue;
    const id = `note-section-${sections.length}`;
    node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } };
    sections.push({ id, text: plainText(node) });
  }
  return sections;
}

/** remark 插件：解析期按文档顺序为二级标题写入唯一 id，与 extractNoteSections 的提取一一对应。 */
export function remarkNoteAnchors() {
  return (tree: unknown) => {
    assignAnchors(tree as MdastNode);
  };
}

/** 解析期统一提取二级标题列表，供阅读器目录使用。 */
export function extractNoteSections(content: string): NoteSection[] {
  const tree = unified().use(remarkParse).parse(content) as unknown as MdastNode;
  return assignAnchors(tree);
}
