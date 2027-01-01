# HWK Studio 项目层级与术语

```text
工作目录（HWK Project）
├── 文件
├── Agent 会话
└── 关联的 EDA 工程
    ├── 工程 A
    │   ├── Board 1
    │   └── Board 2
    └── 工程 B
        └── Board 3
```

- **工作目录（HWK Project）** 代表一个研发项目。文件和 Agent 会话归属研发项目，切换工程或板时保持共享。
- **EDA 工程** 对应嘉立创 EDA 中的工程。一个研发项目可以关联多个 EDA 工程，每个工程可以包含多块板。
- **板（Board）** 是原理图、引脚、组件、BOM、Layout 和 3D 的具体操作对象。选定一块板后，这些视图统一跟随当前板。
