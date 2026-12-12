const countryPrefix = /^(?:\[|［|【|〔|\(|（)\s*(?:奥地利|巴西|加拿大|俄国|俄罗斯|美国|英国|法国|日本|中国|德国|意大利|西班牙|葡萄牙|澳大利亚|新西兰|瑞典|挪威|丹麦|芬兰|印度|韩国|瑞士|荷兰|比利时|美|英|法|日|中|德|俄|意|加|澳|韩)\s*(?:\]|］|】|〕|\)|）)\s*/

export function formatLibraryAuthor(author: string): string {
  return author.trim().replace(countryPrefix, '')
}
