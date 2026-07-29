const express = require('express');
const Client = require('../models/Client');
const Booking = require('../models/Booking');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAdmin, async (req, res) => {
  try {
    const { q } = req.query;
    const filter = q
      ? {
          $or: [
            { name: new RegExp(q, 'i') },
            { email: new RegExp(q, 'i') },
            { phone: new RegExp(q, 'i') },
          ],
        }
      : {};
    const clients = await Client.find(filter).sort({ createdAt: -1 });
    res.json(clients);
  } catch (err) {
    res.status(500).json({ error: 'Could not load clients.', details: err.message });
  }
});

router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);
    if (!client) return res.status(404).json({ error: 'Client not found.' });
    const bookings = await Booking.find({ email: client.email }).sort({ createdAt: -1 });
    res.json({ client, bookings });
  } catch (err) {
    res.status(400).json({ error: 'Invalid client id.' });
  }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const client = await Client.create(req.body);
    res.status(201).json(client);
  } catch (err) {
    res.status(400).json({ error: 'Could not create client.', details: err.message });
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const client = await Client.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!client) return res.status(404).json({ error: 'Client not found.' });
    res.json(client);
  } catch (err) {
    res.status(400).json({ error: 'Could not update client.', details: err.message });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const client = await Client.findByIdAndDelete(req.params.id);
    if (!client) return res.status(404).json({ error: 'Client not found.' });
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: 'Could not delete client.', details: err.message });
  }
});

module.exports = router;