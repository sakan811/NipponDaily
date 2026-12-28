<!-- The table of commands a chapter lists. Each `cmd` is typed in the chapter
     that owns it. -->
<template>
  <div class="table-wrap charm charm--tile charm--scroll">
    <table>
      <thead>
        <tr>
          <th class="command-col">Command</th>
          <th>Does</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in commands" :key="c.cmd">
          <td>
            <code>{{ c.cmd }}</code>
          </td>
          <td><RichText :text="c.does" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import RichText from "./RichText.vue";

defineProps<{ commands: { cmd: string; does: string }[] }>();
</script>

<style scoped>
/* Wide enough for `pnpm data:reference:jlpt` on one line. */
.command-col {
  width: 14rem;
}
</style>
