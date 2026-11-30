import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class ChatAvatar extends StatelessWidget {
  const ChatAvatar({super.key, this.imageUrl, this.name, this.size = 48, this.icon});

  final String? imageUrl;
  final String? name;
  final double size;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final fallback = _ChatAvatarFallback(name: name, size: size, icon: icon);
    if (imageUrl.isNullOrEmpty) return fallback;
    return NetworkImageBuilder.circle(
      imageUrl: imageUrl,
      size: size,
      fit: BoxFit.cover,
      placeholderBuilder: (context) => fallback,
    );
  }
}

class _ChatAvatarFallback extends StatelessWidget {
  const _ChatAvatarFallback({required this.name, required this.size, this.icon});

  final String? name;
  final double size;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final letters = chatInitials(name);
    if (letters == null) {
      if (icon == null) return UserAvatar(size: size);
      return Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: context.colorScheme.onSurface.applyOpacity(0.08), shape: BoxShape.circle),
        child: Icon(icon, size: size * 0.46, color: context.colorScheme.onSurface),
      );
    }
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: context.colorScheme.onSurface.applyOpacity(0.08), shape: BoxShape.circle),
      child: Text(
        letters,
        style: context.textTheme.titleSmall?.copyWith(
          color: context.colorScheme.onSurface,
          fontWeight: FontWeight.w700,
          fontSize: size * 0.34,
          height: 1,
        ),
      ),
    );
  }
}

/// First and last name letters, such as `Freya Shah` -> `FS`. A single name uses its first two letters.
String? chatInitials(String? name) {
  final parts = (name ?? '').trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
  if (parts.isEmpty) return null;
  String letterAt(String word, int index) {
    final chars = word.runes.toList();
    if (index < 0 || index >= chars.length) return '';
    return String.fromCharCode(chars[index]).toUpperCase();
  }

  if (parts.length == 1) {
    final word = parts.first;
    final second = letterAt(word, 1);
    return second.isEmpty ? letterAt(word, 0) : '${letterAt(word, 0)}$second';
  }
  return '${letterAt(parts.first, 0)}${letterAt(parts.last, 0)}';
}

class ChatPlaceholder extends StatelessWidget {
  const ChatPlaceholder({
    super.key,
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
    this.actionIcon = Icons.add,
    this.filledAction = true,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;
  final IconData actionIcon;
  final bool filledAction;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    return LayoutBuilder(
      builder: (context, constraints) {
        final bounded = constraints.maxHeight.isFinite;
        final compact = bounded && constraints.maxHeight < 220;
        final iconBox = compact ? 56.0 : 92.0;
        return SingleChildScrollView(
          padding: EdgeInsets.symmetric(horizontal: Spacing.xxLarge, vertical: compact ? Spacing.small : Spacing.medium),
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: bounded ? constraints.maxHeight - (compact ? Spacing.small : Spacing.medium) * 2 : 0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: iconBox,
                  height: iconBox,
                  decoration: BoxDecoration(color: iconColor.applyOpacity(0.12), shape: BoxShape.circle),
                  child: Icon(icon, size: compact ? 26 : 42, color: iconColor),
                ),
                Gap(compact ? Spacing.small : Spacing.large),
                Text(title, textAlign: TextAlign.center, style: compact ? textTheme.titleSmall : textTheme.titleMedium),
                const Gap(Spacing.small),
                Text(message, textAlign: TextAlign.center, style: textTheme.bodyMedium),
                if (actionLabel != null && onAction != null) ...[
                  Gap(compact ? Spacing.medium : Spacing.xLarge),
                  SizedBox(
                    width: double.infinity,
                    child: filledAction
                        ? ElevatedButton.icon(
                            onPressed: onAction,
                            style: ElevatedButtonPrimaryStyle(context),
                            icon: Icon(actionIcon, size: 18),
                            label: Text(actionLabel!),
                          )
                        : OutlinedButton.icon(
                            onPressed: onAction,
                            icon: Icon(actionIcon, size: 18),
                            label: Text(actionLabel!),
                          ),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}
