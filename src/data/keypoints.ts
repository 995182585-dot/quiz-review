export type KeyLevel = '掌握' | '理解' | '了解'

export interface KeyPoint {
  id: string
  level: KeyLevel
  text: string
  score?: string
}

export interface KeyChapter {
  no: number
  name: string
  weight: number
  points: KeyPoint[]
}

export interface BankKeyNotes {
  focus?: string
  chapters: KeyChapter[]
}

/**
 * 各学科的考点讲义。没有配置的学科，页面会根据题库章节与标签自动汇总考点。
 */
export const BANK_KEY_NOTES: Record<string, BankKeyNotes> = {
  'network-interconnect-2026f': {
    focus:
      '综合配置主要考查：静态路由、VLAN 划分、VLAN 间路由、OSPF 单区域路由、基本 ACL 配置。',
    chapters: [
      {
        no: 1,
        name: '网络基础与设备认知',
        weight: 20,
        points: [
          {
            id: 'ch1-p1',
            level: '掌握',
            score: '10 分',
            text: '计算机网络概述：TCP/IP 与 OSI 模型分层及各层功能、传输介质、拓扑结构分类及特点、常见网络命令。'
          },
          {
            id: 'ch1-p2',
            level: '掌握',
            text: '数据交换方式、数据通信网络构成、二层/三层交换机工作原理、数据转发过程；交换机工作方式及管理方式；对单播帧、广播帧的处理；MAC 地址表。'
          },
          {
            id: 'ch1-p3',
            level: '理解',
            text: 'ARP 原理及工作方式、MAC 地址格式及类型、ARP 表。'
          },
          {
            id: 'ch1-p4',
            level: '掌握',
            score: '5 分',
            text: 'VRP 系统、文件格式、命令及用户级别、常见命令、设备连接方式。'
          },
          {
            id: 'ch1-p5',
            level: '掌握',
            text: '路由器工作原理及数据转发过程、管理方式。'
          }
        ]
      },
      {
        no: 2,
        name: 'VLAN 与端口',
        weight: 20,
        points: [
          {
            id: 'ch2-p1',
            level: '理解',
            text: '冲突域、广播域、以太网帧格式、VLAN 数据帧格式（802.1Q）。'
          },
          {
            id: 'ch2-p2',
            level: '掌握',
            text: 'VLAN 原理、作用、划分方式、VLAN 标签、VID/PVID；Access、Trunk、Hybrid 端口收发过程；VLAN 划分与 VLAN 间路由配置。'
          },
          {
            id: 'ch2-p3',
            level: '了解',
            text: 'GVRP 协议的基本概念。'
          },
          {
            id: 'ch2-p4',
            level: '掌握',
            text: '端口聚合（链路聚合）的概念、作用、模式及应用场景。'
          }
        ]
      },
      {
        no: 3,
        name: 'STP / RSTP',
        weight: 10,
        points: [
          {
            id: 'ch3-p1',
            level: '掌握',
            text: '以太网环路问题、STP 工作过程、STP 时间参数、根端口与指定端口选举、影响根桥选举的参数、STP 端口状态。'
          },
          {
            id: 'ch3-p2',
            level: '了解',
            text: 'RSTP 基本概念，包括端口类型和状态。'
          }
        ]
      },
      {
        no: 4,
        name: 'IP 与路由协议',
        weight: 35,
        points: [
          {
            id: 'ch4-p1',
            level: '掌握',
            text: 'IP 地址及分类、子网划分及掩码、IP 路由的作用与来源、路由优先级。'
          },
          {
            id: 'ch4-p2',
            level: '掌握',
            text: '静态与动态路由分类、特点、应用场景；静态路由及配置（含默认路由、浮动路由）。'
          },
          {
            id: 'ch4-p3',
            level: '掌握',
            text: 'RIP 基本概念、工作原理、防环机制、RIPv1/v2 区别。'
          },
          {
            id: 'ch4-p4',
            level: '掌握',
            text: 'OSPF 基本概念、网络类型、报文类型、Router ID、Area ID、路由类型、DR/BDR 选举、邻接关系建立过程、OSPF 基本配置。'
          }
        ]
      },
      {
        no: 5,
        name: 'ACL',
        weight: 7,
        points: [
          {
            id: 'ch5-p1',
            level: '掌握',
            text: 'ACL 基本概念、工作原理、作用、组成、分类与配置。'
          }
        ]
      },
      {
        no: 6,
        name: '广域网 / NAT / IPv6 / DHCP / WLAN',
        weight: 8,
        points: [
          {
            id: 'ch6-p1',
            level: '了解',
            text: '广域网基本概念、PPP 工作原理与认证模式（PAP/CHAP）。'
          },
          {
            id: 'ch6-p2',
            level: '掌握',
            text: 'NAT 原理及作用、分类与应用场景。'
          },
          {
            id: 'ch6-p3',
            level: '掌握',
            text: 'IPv6 基本概念、地址格式及分类。'
          },
          {
            id: 'ch6-p4',
            level: '掌握',
            text: 'DHCP 原理与配置方式：基于端口、基于地址池、DHCP 中继。'
          },
          {
            id: 'ch6-p5',
            level: '掌握',
            text: 'WLAN 基本概念：CAPWAP、基本设备、组网方式、BSS/BSSID/SSID。'
          }
        ]
      }
    ]
  }
}
