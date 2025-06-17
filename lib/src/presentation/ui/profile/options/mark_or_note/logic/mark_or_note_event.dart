import 'dart:ui';

import 'package:security_saas/src/core/core.dart';

class DeleteNoteData extends PaginationListEvent {
  const DeleteNoteData(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}
