import 'package:flutter/material.dart';

class CommonTileButton extends StatelessWidget {
  final VoidCallback onTap;
  final String text;
  final Color? color;

  const CommonTileButton({
    super.key,
    required this.onTap,
    required this.text,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    return InkWell(
      onTap: onTap,
      child: Container(
        alignment: Alignment.center,
        width: double.infinity,
        height: 45,
        child: Text(
          text,
          style: textTheme.bodyMedium?.copyWith(color:color ?? colorScheme.primary),
          textAlign: TextAlign.center,
        ),
      ),
    );
  }
}
