import 'package:flutter/material.dart';

Widget dateBox({required String title, required VoidCallback onTap}) {
  return Expanded(
    child: GestureDetector(
      onTap: onTap,
      child: Container(
        height: 60,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        decoration: BoxDecoration(border: Border.all(width: 1.0), borderRadius: BorderRadius.circular(8)),
        child: Center(child: Text(title)),
      ),
    ),
  );
}
