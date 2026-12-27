type NodeInfo = { owner: string; modified: string };

export type File = NodeInfo & { type: "file"; content: string };
export type Directory = NodeInfo & {
  type: "directory";
  children: Record<string, FileNode>;
};
export type FileNode = File | Directory;

/** The date the way `ls -l` prints it, such as "Jul  4 10:22". */
export function getTimestamp() {
  const now = new Date();
  const month = now.toLocaleString("en-US", { month: "short" });
  const day = String(now.getDate()).padStart(2);
  return `${month} ${day} ${now.toTimeString().slice(0, 5)}`;
}

export const createFile = (content: string, owner: string): File => ({
  type: "file",
  content,
  owner,
  modified: getTimestamp(),
});

export const createDirectory = (owner: string): Directory => ({
  type: "directory",
  children: {},
  owner,
  modified: getTimestamp(),
});

export const createHome = (): Directory => ({
  type: "directory",
  owner: "user",
  modified: "Jul  4 10:22",
  children: {
    projects: {
      type: "directory",
      owner: "user",
      modified: "Jul  4 11:05",
      children: {
        "secret_project.txt": {
          type: "file",
          owner: "user",
          modified: "Jul  4 11:45",
          content:
            "Project: CHAOS\nStatus: [REDACTED]\nNext Step: Run 'matrix' command.",
        },
        "notes.txt": {
          type: "file",
          owner: "user",
          modified: "Jul  4 11:12",
          content: "To-do:\n1. Become employed\n2. Get a cat\n3. Learn Rust",
        },
      },
    },
    "readme.txt": {
      type: "file",
      owner: "user",
      modified: "Jul  4 10:22",
      content: "Welcome to OloOS v2.0\nUse 'help' to see available commands.",
    },
    config: {
      type: "directory",
      owner: "user",
      modified: "Jul  4 10:25",
      children: {
        "settings.json": {
          type: "file",
          owner: "user",
          modified: "Jul  4 10:30",
          content: '{ "theme": "olo_green", "matrix_mode": true }',
        },
      },
    },
  },
});

/** Turns any path into one like "~/projects/notes.txt". "/" is home as well. */
export function resolvePath(path: string, cwd: string) {
  const isAbsolute = /^[~/]/.test(path);
  const names = isAbsolute ? [] : cwd.split("/").slice(1);

  for (const name of path.replace(/^~/, "").split("/")) {
    if (name === "..") names.pop();
    else if (name && name !== ".") names.push(name);
  }
  return ["~", ...names].join("/");
}

export function splitPath(path: string) {
  const slash = path.lastIndexOf("/");
  return { parent: path.slice(0, slash), name: path.slice(slash + 1) };
}

// The functions below take paths from resolvePath.

export function getNode(home: Directory, path: string): FileNode | undefined {
  let node: FileNode = home;
  for (const name of path.split("/").slice(1)) {
    if (node.type === "file" || !Object.hasOwn(node.children, name)) return;
    node = node.children[name];
  }
  return node;
}

/** Adds or replaces a node. Returns false when its directory doesn't exist. */
export function putNode(home: Directory, path: string, node: FileNode) {
  const { parent, name } = splitPath(path);
  const directory = getNode(home, parent);
  if (directory?.type !== "directory") return false;

  directory.children[name] = node;
  return true;
}

export function removeNode(home: Directory, path: string) {
  const { parent, name } = splitPath(path);
  const directory = getNode(home, parent);
  if (directory?.type === "directory") delete directory.children[name];
}
