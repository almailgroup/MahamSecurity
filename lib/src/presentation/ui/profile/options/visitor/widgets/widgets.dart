import 'package:flutter/material.dart';

Widget iconTextRow({
  required IconData icon,
  required String text,
  required Color color,
  required Color textColor,
}) {
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: color),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: TextStyle(color: textColor),
          ),
        ),
      ],
    ),
  );
}
