import data from '../data/code-templates.json';

/** A starting point for the user's own code step. The same file is run by the Python tests. */
export interface CodeTemplate {
  id: string;
  title: string;
  mode: 'each' | 'train' | 'learn';
  placement: 'before_encoding' | 'end';
  tasks: ('regression' | 'classification')[];
  description: string;
  code: string;
}

export const CODE_TEMPLATES = data as CodeTemplate[];
