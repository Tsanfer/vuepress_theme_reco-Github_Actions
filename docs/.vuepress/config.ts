import { viteBundler } from '@vuepress/bundler-vite'
import { defineUserConfig } from 'vuepress'
import { recoTheme } from 'vuepress-theme-reco'

const commentConfig =
  process.env.LEANCLOUD_APP_ID && process.env.LEANCLOUD_APP_KEY
    ? {
        type: 'valine',
        options: {
          appId: process.env.LEANCLOUD_APP_ID,
          appKey: process.env.LEANCLOUD_APP_KEY,
        },
      }
    : undefined

export default defineUserConfig({
  lang: 'zh-CN',
  title: "Tsanfer's Blog",
  description: '网络空间无限宽广',
  head: [
    ['link', { rel: 'icon', href: '/favicon.svg' }],
    [
      'meta',
      {
        name: 'viewport',
        content: 'width=device-width,initial-scale=1,user-scalable=no',
      },
    ],
    [
      'script',
      {},
      `(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)}
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)
      })(window, document, "clarity", "script", "v882qv7wii");`,
    ],
  ],
  theme: recoTheme({
    logo: '/avatar.svg',
    repo: 'Tsanfer/vuepress_theme_reco-Github_Actions',
    primaryColor: '#4285F4',
    colorMode: 'auto',
    navbar: [
      { text: '主页', link: '/', icon: 'reco-home' },
      {
        text: '分类',
        children: [
          { text: '计算机', link: '/categories/jisuanji/1.html' },
          { text: '前端', link: '/categories/qianduan/1.html' },
          { text: 'MCU', link: '/categories/MCU/1.html' },
          { text: 'Hack', link: '/categories/Hack/1.html' },
          { text: '工具', link: '/categories/gongju/1.html' },
          { text: '其他', link: '/categories/qita/1.html' },
        ],
      },
      { text: '标签', link: '/tags/jisuanjixitong/1.html' },
      {
        text: '联系',
        children: [
          { text: 'GitHub', link: 'https://github.com/Tsanfer' },
          { text: 'CSDN', link: 'https://blog.csdn.net/qq_27961843/' },
          { text: 'BiliBili', link: 'https://space.bilibili.com/12167681' },
          { text: '豆瓣', link: 'https://www.douban.com/people/219819109' },
          { text: '网易云音乐', link: 'https://music.163.com/#/user/home?id=69696518' },
          { text: 'QQ', link: 'tencent://message/?uin=1124851454' },
          { text: 'Twitter', link: 'https://twitter.com/a1124851454' },
          { text: 'Gmail', link: 'mailto:a1124851454@gmail.com' },
        ],
      },
    ],
    socialLinks: [
      { icon: 'reco-github', link: 'https://github.com/Tsanfer' },
      { icon: 'reco-bilibili', link: 'https://space.bilibili.com/12167681' },
      { icon: 'reco-douban', link: 'https://www.douban.com/people/219819109' },
      { icon: 'reco-twitter', link: 'https://twitter.com/a1124851454' },
      { icon: 'reco-mail', link: 'mailto:a1124851454@gmail.com' },
    ],
    categoriesText: '分类',
    tagsText: '标签',
    lastUpdated: true,
    lastUpdatedText: '最后更新时间',
    author: 'Tsanfer',
    authorAvatar: '/avatar.svg',
    ...(commentConfig ? { commentConfig } : {}),
    series: {
      '/views/': [
        {
          text: '计算机',
          children: [
            { text: 'Windows、WSL、WebDAV 与系统分区备份', link: '/views/Computer/Windows_WSL_terminal_WebDAV_PartitionBackup.html' },
            { text: '常用存储硬件标准', link: '/views/Computer/Storage_hardware.html' },
            { text: 'C92 OpenWrt、DNS 与 Swap', link: '/views/Computer/C92_Openwrt_DNS_Swap.html' },
          ],
        },
        {
          text: '前端',
          children: [
            { text: 'VuePress Reco 与 GitHub Actions', link: '/views/frontEnd/vuepress_theme_reco-Github_Actions.html' },
            { text: 'VuePress、GitHub Pages 与 Travis CI', link: '/views/frontEnd/VuePress_GithubPages_TravisCI.html' },
            { text: 'Sphinx、GitHub 与 Read the Docs', link: '/views/frontEnd/Sphinx_GitHub_ReadtheDocs.html' },
          ],
        },
        {
          text: 'MCU',
          children: [
            { text: 'Linux board NFS', link: '/views/MCU/Linux_board_NFS.html' },
            { text: '蓝桥杯单片机竞赛准备', link: '/views/MCU/First_Prepare_for_Lanqiao_Cup_MCU_Competition.html' },
            { text: 'ESP32 Wi-Fi 定时发送 HTTP(S)', link: '/views/MCU/ESP32_Wi-Fi_schedule_HTTP(S).html' },
          ],
        },
        {
          text: 'Hack',
          children: [
            { text: 'Cheat Engine 修改 Kingdom Rush', link: '/views/Hack/Cheat_engine-Kingdom_rush.html' },
          ],
        },
        {
          text: '工具',
          children: [
            { text: 'Frp 和 Docker 远程控制 Windows', link: '/views/Tool/Frp_Docker_SSH_RDP.html' },
          ],
        },
        {
          text: '其他',
          children: [
            { text: '没有完美的系统：辩证法视角下的计算机架构演进与实践论', link: '/views/Others/Computer-system-design-philosophy-2026-07-20.html' },
          ],
        },
      ],
    },
  }),
  bundler: viteBundler(),
})
