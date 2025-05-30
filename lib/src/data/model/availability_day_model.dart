import 'dart:ui';
import 'package:equatable/equatable.dart';

class AvailabilityDayModel extends Equatable {
  final String name;
  final String short;
  final Color color;
  final bool available;

  const AvailabilityDayModel({
    required this.name,
    required this.short,
    required this.color,
    this.available = false,
  });

  AvailabilityDayModel copyWith({bool? available}) {
    return AvailabilityDayModel(
      name: name,
      short: short,
      color: color,
      available: available ?? this.available,
    );
  }

  @override
  List<Object?> get props => [name, short, color,available];
}

