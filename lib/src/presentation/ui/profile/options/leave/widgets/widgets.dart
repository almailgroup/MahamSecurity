import 'package:flutter/material.dart';

class CommonTileButton extends StatelessWidget {
  final VoidCallback onTap;
  final String text;

  const CommonTileButton({
    super.key,
    required this.onTap,
    required this.text,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    return GestureDetector(
      onTap: onTap,
      child: Container(
        alignment: Alignment.center,
        color: Colors.transparent,
        width: double.infinity,
        height: 45,
        child: Text(
          text,
          style: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
          textAlign: TextAlign.center,
        ),
      ),
    );
  }
}
