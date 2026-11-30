import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

const idField = JsonKey(name: '_id');

abstract base class BaseEntity with EquatableMixin {
  const BaseEntity({required this.id});

  @idField
  final String id;

  @override
  List<Object?> get props => [id];
}
