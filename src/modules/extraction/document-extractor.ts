export type ExtractedSection = {
  content: string;
  locator: string;
};

export type ExtractedDocument = {
  sections: ExtractedSection[];
};

export async function extractDocument(_filePath: string): Promise<ExtractedDocument> {
  throw new Error('Document extraction is not implemented in the safe scaffold.');
}
