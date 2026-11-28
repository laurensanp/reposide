import { expect, test } from 'claude-code/testing'
import { parseCrash, pinMatches } from '../hooks/register'

const CTX = { pkg: 'com.weiter', modId: 'weiter', pins: '{"id":"weiter","depends":{"voxy":">=0.2.20"}}\nsodium_version=0.9.3\nvitrail-0.13.0-beta.jar\n' }

test('a Minecraft crash report gives exception, own frame, pinned mods and environment', async () => {
  const report = [
    '---- Minecraft Crash Report ----',
    'Description: Rendering overlay',
    '',
    'java.lang.IllegalStateException: Cannot add semaphore operation while inside RenderPass',
    '\tat com.mojang.blaze3d.Foo.bar(Foo.java:10)',
    '\tat net.minecraft.client.Level.handler$zza000$weiter$draw(Level.java:5)',
    '\tat com.weiter.VoxyFrame.render(VoxyFrame.java:120)',
    '-- System Details --',
    '\tOperating System: Windows 11 (amd64) version 10.0',
    '\tJava Version: 25.0.1, Microsoft',
    '\tBackend API: NVIDIA GeForce RTX 4080/PCIe/SSE2 GL version 4.6',
    '\tLaunched Version: fabric-loader-0.17.2-26.3',
    '\tFabric Mods: ',
    '\t\tsodium: Sodium 0.9.2+mc26.3',
    '\t\tvoxy: Voxy 0.2.20-beta',
    '\t\tweiter: WEITER 1.0.0',
    '\t\tmodmenu: Mod Menu 15.0.0',
  ].join('\n')
  const p = parseCrash(report, CTX)
  expect(p.exception).toBe('java.lang.IllegalStateException: Cannot add semaphore operation while inside RenderPass')
  expect(p.frame).toBe('net.minecraft.client.Level.handler$zza000$weiter$draw(Level.java:5)') // a mixin of the mod counts
  expect(p.modCount).toBe(4)
  expect(p.mods.map(m => `${m.id} ${m.version} ${m.pin ?? '-'}`)).toEqual(['sodium 0.9.2+mc26.3 0.9.3', 'voxy 0.2.20-beta 0.2.20', 'weiter 1.0.0 -'])
  expect(pinMatches('0.9.2+mc26.3', '0.9.3')).toBe(false)
  expect(pinMatches('0.2.20-beta', '0.2.20')).toBe(true)
  expect(Object.fromEntries(p.env)).toEqual({
    GPU: 'NVIDIA GeForce RTX 4080/PCIe/SSE2 GL version 4.6', Java: '25.0.1, Microsoft', Launcher: 'fabric-loader-0.17.2-26.3', OS: 'Windows 11 (amd64) version 10.0',
  })
})

test('latest.log lists mods with dashes; hs_err gives its signal and frame; other text gives nothing', async () => {
  const log = '[12:00:01] [main/INFO]: Loading 3 mods:\n\t- sodium 0.9.3+mc26.3\n\t- vitrail 0.13.0-beta\n\t   |-- fabric-api-base 0.4.62\n[12:00:09] [Render thread/INFO]: Using shaderpack: ComplementaryReimagined_r5.4.zip'
  const p = parseCrash(log, CTX)
  expect(p.mods.map(m => `${m.id} ${m.pin}`)).toEqual(['sodium 0.9.3', 'vitrail 0.13.0-beta'])
  expect(p.modCount).toBe(3)
  expect(p.env).toEqual([['Shader pack', 'ComplementaryReimagined_r5.4.zip']])
  const hs = parseCrash('# A fatal error has been detected by the Java Runtime Environment:\n#\n#  EXCEPTION_ACCESS_VIOLATION (0xc0000005) at pc=0x1\n# Problematic frame:\n# C  [nvoglv64.dll+0xabc]\n', CTX)
  expect(hs.exception).toBe('EXCEPTION_ACCESS_VIOLATION (0xc0000005) at pc=0x1')
  expect(hs.frame).toBe('C  [nvoglv64.dll+0xabc]')
  const none = parseCrash('npm ERR! something', { pkg: '', modId: '', pins: '' })
  expect(none).toEqual({ mods: [], modCount: 0, env: [] })
})
