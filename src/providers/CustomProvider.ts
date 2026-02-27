import { TreeItem } from 'vscode'
import { BaseProvider, TreeNode } from './BaseProvider'
import G from '../global'
import { V2ex } from '../v2ex'

export default class CustomProvider extends BaseProvider {
  private rootElements: TreeNode[] = []
  private _tipNode = new TreeNode('还没有添加自定义节点', false)
  private _loadingNodes = new Set<TreeNode>()

  constructor() {
    super()

    this.refreshNodeList()
  }

  /**
   * 刷新节点列表
   */
  refreshNodeList() {
    const customNodes = G.getCustomNodes()
    if (customNodes.length) {
      this.rootElements = customNodes.map<TreeNode>(n => {
        const treeNode = new TreeNode(n.title, true)
        treeNode.nodeName = n.name
        return treeNode
      })
    } else {
      this.rootElements = [this._tipNode]
    }
    this._onDidChangeTreeData.fire(undefined)
  }

  private async loadPage(root: TreeNode, page: number): Promise<void> {
    const res = await V2ex.getTopicListByNode(root.nodeName!, page)
    root.currentPage = page
    root.totalPage = res.totalPage
    root.description = res.totalPage > 1 ? `第 ${page} 页` : undefined

    const children: TreeNode[] = []

    if (page > 1) {
      const prev = new TreeNode('‹ 上一页', false)
      prev.contextValue = 'nav'
      prev.command = {
        title: '上一页',
        command: 'v2ex-custom.prevPage',
        arguments: [root]
      }
      children.push(prev)
    }

    res.list.forEach(topic => {
      const child = new TreeNode(topic.title, false)
      child.topicId = topic.id
      child.command = {
        title: topic.title,
        command: 'v2ex.topicItemClick',
        tooltip: topic.title,
        arguments: [child]
      }
      children.push(child)
    })

    if (page < res.totalPage) {
      const next = new TreeNode('下一页 ›', false)
      next.contextValue = 'nav'
      next.command = {
        title: '下一页',
        command: 'v2ex-custom.nextPage',
        arguments: [root]
      }
      children.push(next)
    }

    root.children = children
    console.log(`获取到【${root.label}】第 ${page}/${res.totalPage} 页数据：${res.list.length}条`)
  }

  async prevPage(root: TreeNode): Promise<void> {
    if (this._loadingNodes.has(root)) return
    this._loadingNodes.add(root)
    try {
      await this.loadPage(root, root.currentPage - 1)
      this._onDidChangeTreeData.fire(root)
    } finally {
      this._loadingNodes.delete(root)
    }
  }

  async nextPage(root: TreeNode): Promise<void> {
    if (this._loadingNodes.has(root)) return
    this._loadingNodes.add(root)
    try {
      await this.loadPage(root, root.currentPage + 1)
      this._onDidChangeTreeData.fire(root)
    } finally {
      this._loadingNodes.delete(root)
    }
  }

  /**
   * 刷新指定节点
   */
  async refreshRoot(root: TreeNode) {
    delete root.children
    root.currentPage = 1
    root.description = undefined
    this._onDidChangeTreeData.fire(root)
  }

  /**
   * 刷新全部数据
   */
  refreshAll() {
    this.rootElements.forEach(root => {
      // 只刷新已经加载过的节点数据
      if (root.children) {
        this.refreshRoot(root)
      }
    })
  }

  getTreeItem(element: TreeNode): TreeItem | Thenable<TreeItem> {
    return element
  }

  async getChildren(element?: TreeNode): Promise<TreeNode[]> {
    if (element === undefined) {
      return this.rootElements
    }
    if (element.children) {
      return element.children
    } else {
      await this.loadPage(element, 1)
      return element.children!
    }
  }
}
