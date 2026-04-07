---
name: usecontainer
description: A skill that leverages Discord.js V14 Display Components (Container Builder, Text Display Builder, etc.) instead of Message Embeds.
---

# Use Container V2 (Display Components) Skill

## Introduction
This skill outlines how to use the modern "Display Components" system available in discord.js (often referred to as Container V2). When using this system, you **DO NOT** use traditional `MessageEmbed` or `EmbedBuilder` components. Instead, you construct messages using display layout elements and flag the message with `MessageFlags.IsComponentsV2`.

## Core Requirements
1. **Always use the IsComponentsV2 Flag:** 
   When sending a message using display components, you MUST pass the flag:
   ```javascript
   flags: MessageFlags.IsComponentsV2
   ```
2. **Strict Limitations:**
   - You CANNOT send `content`, `poll`, `embeds`, or `stickers`.
   - The total characters across all text display components cannot exceed 4000.
   - Up to 40 total components maximum per message (nested included).

## Available Display Component Builders
When structuring a UI with this skill, depend heavily on these classes from `discord.js`:
- `ContainerBuilder`: Wraps other components in a visually distinct rounded box with an optional accent color on the left.
- `TextDisplayBuilder`: Lets you add markdown-formatted text.
- `SectionBuilder`: Represents text (1 to 3 TextDisplay components) and an accessory like a button or thumbnail.
- `ThumbnailBuilder`: Visually similar to the thumbnail field inside an embed, used as a Section accessory.
- `SeparatorBuilder`: Adds vertical padding and visual divisions between components.
- `MediaGalleryBuilder` / `FileBuilder`: To display uploaded files securely within components.

## Code Example: Sending a Container Ticket Panel
```javascript
const { 
  ContainerBuilder, 
  TextDisplayBuilder, 
  SectionBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  MessageFlags,
  ActionRowBuilder
} = require('discord.js');

// Create the container equivalent of an embed
const ticketContainer = new ContainerBuilder()
    .setAccentColor(0x2b2d31) // Left color accent like embeds
    .addTextDisplayComponents((textDisplay) => 
        textDisplay.setContent('### 🎫 نظام التذاكر - Ticket System\nالرجاء اختيار القسم المناسب لفتح تذكرة من الأزرار بالأسفل:')
    )
    .addSectionComponents((section) => section
        .addTextDisplayComponents((textDisplay) => textDisplay.setContent('❓ **Help & Support** - شرح ومساعدة'))
        .setButtonAccessory((button) => button.setCustomId('ticket_help').setLabel('مساعدة').setStyle(ButtonStyle.Primary))
    )
    .addSeparatorComponents((separator) => separator);

// Send the container replacing traditional embeds
await interaction.reply({
    components: [ticketContainer],
    flags: MessageFlags.IsComponentsV2
});
```

## How to use this when coding
Whenever writing a feature for a bot that needs rich layouts, you MUST utilize `ContainerBuilder`, `TextDisplayBuilder`, and related classes instead of `EmbedBuilder`.
